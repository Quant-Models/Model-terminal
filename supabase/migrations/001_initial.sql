-- Initial schema for Model Terminal backend
-- Run in Supabase SQL Editor or via `supabase db push`

-- Profiles (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Workspaces
CREATE TABLE IF NOT EXISTS workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  model_id TEXT NOT NULL,
  parameters JSONB DEFAULT '{}',
  scenarios JSONB DEFAULT '{}',
  presets JSONB DEFAULT '{}',
  favorites JSONB DEFAULT '[]',
  is_public BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Model Runs
CREATE TABLE IF NOT EXISTS model_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE SET NULL,
  model_id TEXT NOT NULL,
  inputs JSONB NOT NULL,
  outputs JSONB,
  execution_mode TEXT DEFAULT 'client',
  execution_time_ms INTEGER,
  status TEXT DEFAULT 'completed',
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_workspaces_user ON workspaces(user_id);
CREATE INDEX IF NOT EXISTS idx_model_runs_user ON model_runs(user_id);
CREATE INDEX IF NOT EXISTS idx_model_runs_workspace ON model_runs(workspace_id);

-- Row Level Security
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can CRUD own workspaces" ON workspaces
  USING (auth.uid() = user_id);

CREATE POLICY "Users can CRUD own runs" ON model_runs
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view own profile" ON profiles
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON profiles
  USING (auth.uid() = id);
