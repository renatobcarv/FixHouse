-- HomeSafe-IA Database Schema

-- 1. Categories Table
create table categories (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  icon text,
  color text,
  description text,
  display_order int default 0,
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Problems / Subcategories Table
create table problems (
  id uuid default gen_random_uuid() primary key,
  category_id uuid references categories(id) on delete cascade,
  title text not null,
  description text,
  risk_level text check (risk_level in ('Baixo', 'Médio', 'Alto')),
  price decimal(10,2) default 0,
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Guides Table (The paid content)
create table guides (
  id uuid default gen_random_uuid() primary key,
  problem_id uuid references problems(id) on delete cascade,
  title text not null,
  expected_result text,
  estimated_time text,
  savings text,
  video_url text,
  steps jsonb default '[]'::jsonb,
  checklist jsonb default '[]'::jsonb,
  mistakes jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Videos Table
create table videos (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  url text not null,
  thumbnail_url text,
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. Products Table (Shopping list)
create table products (
  id uuid default gen_random_uuid() primary key,
  guide_id uuid references guides(id) on delete cascade,
  name text not null,
  image_emoji text, -- Using emoji for now as requested in components
  reason text,
  price_range text,
  compatibility text,
  purchase_link text,
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. Profiles Table (Users & Roles)
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  email text,
  role text default 'user' check (role in ('admin', 'user')),
  full_name text,
  avatar_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 7. Purchases Table
create table purchases (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade,
  guide_id uuid references guides(id),
  package_id uuid, -- Reference to a packages table if created
  amount decimal(10,2),
  status text default 'completed',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 8. Page Content Table (For Dynamic Landing Page)
create table page_content (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  slug text unique not null,
  content jsonb default '{}'::jsonb,
  status text default 'Rascunho' check (status in ('Publicado', 'Rascunho')),
  last_update timestamp with time zone default timezone('utc'::text, now()) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Row Level Security (RLS)
alter table categories enable row level security;
alter table problems enable row level security;
alter table guides enable row level security;
alter table videos enable row level security;
alter table products enable row level security;
alter table profiles enable row level security;
alter table purchases enable row level security;
alter table page_content enable row level security;

-- Policies: Public Read Access for active content
create policy "Public can read active categories" on categories for select using (is_active = true);
create policy "Public can read active problems" on problems for select using (is_active = true);
create policy "Public can read published page content" on page_content for select using (status = 'Publicado');

-- Paid content (guides) requires purchase check (simplified for now)
create policy "Users can read purchased guides" on guides for select 
using (
  exists (
    select 1 from purchases 
    where purchases.guide_id = guides.id 
    and purchases.user_id = auth.uid()
  )
);

-- Admin Policies: Full access for admins
create policy "Admins have full access on categories" on categories using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins have full access on problems" on problems using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins have full access on guides" on guides using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins have full access on videos" on videos using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins have full access on products" on products using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins have full access on page_content" on page_content using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins have full access on purchases" on purchases using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins have full access on profiles" on profiles using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
