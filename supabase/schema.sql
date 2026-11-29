-- Denge — Supabase PostgreSQL Şeması ve Güvenlik (RLS) Politikaları
-- Bu dosyayı Supabase Dashboard -> SQL Editor bölümüne yapıştırıp Run butonuna basın.

-- 1. Kullanıcı Profilleri Tablosu
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    gender TEXT CHECK (gender IN ('male', 'female')),
    age INTEGER CHECK (age BETWEEN 13 AND 100),
    height_cm NUMERIC(5,1) CHECK (height_cm BETWEEN 120 AND 230),
    weight_kg NUMERIC(5,1) CHECK (weight_kg BETWEEN 35 AND 250),
    activity_level TEXT CHECK (activity_level IN ('normal', 'light', 'moderate', 'very_active')),
    goal_type TEXT CHECK (goal_type IN ('lose_mild', 'lose_standard', 'maintain', 'gain_mild', 'gain_fast')),
    daily_calorie_target INTEGER DEFAULT 2000,
    daily_protein_target_g INTEGER DEFAULT 120,
    daily_carbs_target_g INTEGER DEFAULT 220,
    daily_fat_target_g INTEGER DEFAULT 65,
    daily_water_target_ml INTEGER DEFAULT 2500,
    onboarding_completed BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Öğün Kayıtları Tablosu
CREATE TABLE IF NOT EXISTS public.meal_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    meal_category TEXT NOT NULL CHECK (meal_category IN ('breakfast', 'lunch', 'dinner', 'snack')),
    input_type TEXT NOT NULL CHECK (input_type IN ('image', 'text', 'barcode', 'label', 'manual')),
    meal_name TEXT NOT NULL,
    total_calories INTEGER NOT NULL CHECK (total_calories >= 0),
    protein_g NUMERIC(6,1) DEFAULT 0,
    carbs_g NUMERIC(6,1) DEFAULT 0,
    fat_g NUMERIC(6,1) DEFAULT 0,
    items JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Su Takibi Tablosu (Her kullanıcı için gün başına 1 satır)
CREATE TABLE IF NOT EXISTS public.water_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount_ml INTEGER NOT NULL DEFAULT 0 CHECK (amount_ml >= 0),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, log_date)
);

-- 4. Haftalık AI Değerlendirmeleri Tablosu (Kota tasarrufu için önbellek)
CREATE TABLE IF NOT EXISTS public.weekly_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    week_start DATE NOT NULL,
    overall_status TEXT NOT NULL,
    summary TEXT NOT NULL,
    highlights JSONB DEFAULT '[]'::jsonb,
    next_week_tip TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, week_start)
);

-- 5. Kişisel Barkod Hafızası (Paket arkasından okutulan ürünlerin önbelleği)
CREATE TABLE IF NOT EXISTS public.barcode_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    product_name TEXT NOT NULL,
    brand TEXT,
    package_weight_g INTEGER DEFAULT 100,
    calories_100g INTEGER NOT NULL CHECK (calories_100g >= 0),
    protein_100g NUMERIC(6,1) DEFAULT 0,
    carbs_100g NUMERIC(6,1) DEFAULT 0,
    fat_100g NUMERIC(6,1) DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, code)
);

-- Performans İndeksleri
CREATE INDEX IF NOT EXISTS idx_meal_logs_user_date ON public.meal_logs (user_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_water_logs_user_date ON public.water_logs (user_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_weekly_reviews_user_week ON public.weekly_reviews (user_id, week_start DESC);
CREATE INDEX IF NOT EXISTS idx_barcode_products_user_code ON public.barcode_products (user_id, code);

-- Yeni kullanıcı kayıt olduğunda otomatik boş profil oluşturan güvenli Trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name)
    VALUES (NEW.id, NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''))
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Row Level Security (RLS) Aktivasyonu
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barcode_products ENABLE ROW LEVEL SECURITY;

-- Güvenlik Politikaları (Kullanıcı sadece kendi verisine erişebilir)
DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;
CREATE POLICY "Users manage own profile" ON public.profiles
    FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users manage own meals" ON public.meal_logs;
CREATE POLICY "Users manage own meals" ON public.meal_logs
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own water" ON public.water_logs;
CREATE POLICY "Users manage own water" ON public.water_logs
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own weekly reviews" ON public.weekly_reviews;
CREATE POLICY "Users manage own weekly reviews" ON public.weekly_reviews
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own barcode products" ON public.barcode_products;
CREATE POLICY "Users manage own barcode products" ON public.barcode_products
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- API Rol Yetkileri (Yeni Supabase projelerinde zorunlu; RLS politikaları satır güvenliğini korumaya devam eder)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    public.profiles,
    public.meal_logs,
    public.water_logs,
    public.weekly_reviews,
    public.barcode_products
TO authenticated;
