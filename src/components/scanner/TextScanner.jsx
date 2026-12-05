import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Sparkles, Square } from 'lucide-react';
import { analyzeText, transcribeAudio } from '../../lib/api.js';

const EXAMPLE_PROMPTS = [
  '2 haşlanmış yumurta, 1 dilim tam buğday ekmeği, 5 zeytin',
  '1 kase mercimek çorbası ve 1 porsiyon ızgara tavuk',
  '1 avuç çiğ badem ve 1 fincan sade Türk kahvesi',
];

const MAX_RECORD_SECONDS = 30;

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function canUseMediaRecorder() {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator?.mediaDevices?.getUserMedia)
  );
}

function pickSupportedAudioMime() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Ses dosyası okunamadı.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      resolve(base64);
    };
    reader.readAsDataURL(blob);
  });
}

function joinTranscript(baseText, addition) {
  const cleanAdd = String(addition || '').trim();
  const cleanBase = String(baseText || '').trim();
  if (!cleanAdd) return cleanBase;
  if (!cleanBase) return cleanAdd;
  return `${cleanBase} ${cleanAdd}`;
}

export default function TextScanner({ onAnalyzed }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [listenMode, setListenMode] = useState(null); // 'speech' | 'recorder' | null
  const [recordSeconds, setRecordSeconds] = useState(0);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const baseTextRef = useRef('');
  const preferRecorderRef = useRef(false);
  const cancelledRef = useRef(false);

  const voiceSupported = Boolean(getSpeechRecognitionCtor() || canUseMediaRecorder());

  function cleanupAudioResources() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop error
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore stop error
      }
      mediaRecorderRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setListening(false);
    setListenMode(null);
    setRecordSeconds(0);
  }

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanupAudioResources();
    };
  }, []);

  async function startRecorderFallback() {
    if (!canUseMediaRecorder()) {
      setError('Bu tarayıcıda ses kaydı desteklenmiyor. Metni klavyeyle yazabilirsiniz.');
      return;
    }

    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      baseTextRef.current = text;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        mediaRecorderRef.current = null;
        setListening(false);
        setListenMode(null);
        setRecordSeconds(0);

        if (cancelledRef.current) return;
        const chunks = chunksRef.current;
        chunksRef.current = [];
        if (!chunks.length) return;

        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: actualMime });
        if (blob.size < 512) return;

        setTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const result = await transcribeAudio(base64, actualMime);
          if (result?.text) {
            setText(joinTranscript(baseTextRef.current, result.text));
          } else {
            setError('Konuşma algılanamadı. Mikrofona yakın konuşup tekrar deneyin.');
          }
        } catch (err) {
          setError(err?.message || 'Ses kaydı yazıya çevrilemedi.');
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start(250);
      setListening(true);
      setListenMode('recorder');
      setRecordSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS && mediaRecorderRef.current?.state === 'recording') {
            mediaRecorderRef.current.stop();
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      cleanupAudioResources();
      const name = String(err?.name || '');
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofon izni verin.');
      } else {
        setError('Mikrofon başlatılamadı. Cihazınızda mikrofon erişimi olduğundan emin olun.');
      }
    }
  }

  function startSpeechRecognition() {
    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor || preferRecorderRef.current) {
      startRecorderFallback();
      return;
    }

    setError('');
    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'tr-TR';
      recognition.interimResults = true;
      recognition.continuous = false;

      baseTextRef.current = text;
      recognitionRef.current = recognition;
      setListening(true);
      setListenMode('speech');

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0]?.transcript || '';
        }
        setText(joinTranscript(baseTextRef.current, transcript));
      };

      recognition.onerror = (event) => {
        const errCode = event?.error;
        recognitionRef.current = null;
        setListening(false);
        setListenMode(null);

        if (errCode === 'not-allowed' || errCode === 'permission-denied') {
          setError('Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofon izni verin.');
          return;
        }
        if (errCode === 'no-speech') {
          setError('Ses algılanamadı. Mikrofona yaklaşıp tekrar konuşun.');
          return;
        }
        if (errCode === 'aborted') {
          return;
        }

        // Fall back to MediaRecorder + server transcription (e.g. iOS PWA / Brave / network block)
        if (canUseMediaRecorder()) {
          preferRecorderRef.current = true;
          startRecorderFallback();
        } else {
          setError('Canlı ses tanıma şu anda kullanılamıyor. Metni klavyeyle yazabilirsiniz.');
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
        setListenMode(null);
      };

      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setListenMode(null);
      if (canUseMediaRecorder()) {
        preferRecorderRef.current = true;
        startRecorderFallback();
      } else {
        setError('Sesle yazdırma başlatılamadı.');
      }
    }
  }

  function handleToggleVoice() {
    if (listening) {
      if (listenMode === 'speech' && recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          cleanupAudioResources();
        }
      } else if (listenMode === 'recorder' && mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      } else {
        cleanupAudioResources();
      }
      return;
    }

    if (preferRecorderRef.current || !getSpeechRecognitionCtor()) {
      startRecorderFallback();
    } else {
      startSpeechRecognition();
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (listening) {
      cleanupAudioResources();
    }

    const clean = text.trim();
    if (clean.length < 2) {
      setError('Lütfen yediğin veya içtiğin şeyi kısaca yaz.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const result = await analyzeText(clean);
      if (!result?.is_food) {
        setError(
          result?.note ||
            'Yazılan ifade bir yiyecek veya içecek olarak algılanamadı. Örn: "1 kase yoğurt ve 1 muz"'
        );
        return;
      }
      onAnalyzed({
        input_type: 'text',
        ...result,
      });
    } catch (err) {
      setError(err?.message || 'Metin analiz edilemedi.');
    } finally {
      setLoading(false);
    }
  }

  const timerLabel = `0:${String(recordSeconds).padStart(2, '0')}`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-700">
            Ne yedin veya içtin?
          </label>

          {voiceSupported && (
            <button
              type="button"
              disabled={loading || transcribing}
              onClick={handleToggleVoice}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition active:scale-95 disabled:opacity-60 ${
                listening
                  ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              {listening ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>
                    {listenMode === 'recorder'
                      ? `Durdur (${timerLabel})`
                      : 'Dinleniyor · Durdur'}
                  </span>
                </>
              ) : transcribing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Yazıya çevriliyor...</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  <span>Sesle Yaz</span>
                </>
              )}
            </button>
          )}
        </div>

        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Örn. 1 avuç ceviz, 1 bardak yarım yağlı süt ve 1 muz — veya Sesle Yaz'a dokun"
          className="w-full p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-none"
        />

        {listening && (
          <p className="text-[11px] font-medium text-emerald-700">
            Türkçe konuşabilirsiniz — bitince Durdur&apos;a basın, isterseniz metni düzenleyin.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-500">Hızlı Örnekler:</div>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setText(example)}
              className="text-left text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 transition"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || transcribing}
        className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Analiz Ediliyor...
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            Yapay Zeka ile Hesapla
          </>
        )}
      </button>
    </form>
  );
}
