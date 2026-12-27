-- Agent-to-Agent Communication Tables

-- Agent registry: known agents (brand agents, platform agents)
CREATE TABLE public.agent_registry (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_id text NOT NULL UNIQUE,
  agent_type text NOT NULL CHECK (agent_type IN ('creator', 'brand', 'platform')),
  name text NOT NULL,
  platform text NOT NULL,
  endpoint text NOT NULL,
  public_key text,
  verified boolean NOT NULL DEFAULT false,
  capabilities text[] DEFAULT '{}',
  metadata jsonb DEFAULT '{}',
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Agent messages: all inbound and outbound agent communications
CREATE TABLE public.agent_messages (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  message_id text NOT NULL UNIQUE,
  thread_id text NOT NULL,
  in_reply_to text,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  message_type text NOT NULL,
  from_agent_id text NOT NULL,
  from_agent_name text NOT NULL,
  to_agent_id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'sent', 'delivered', 'failed', 'read')),
  requires_human_approval boolean NOT NULL DEFAULT true,
  human_approved_at timestamptz,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Agent conversations: thread-level tracking
CREATE TABLE public.agent_conversations (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  thread_id text NOT NULL UNIQUE,
  remote_agent_id text NOT NULL,
  remote_agent_name text NOT NULL,
  remote_agent_type text NOT NULL,
  subject text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'rejected', 'expired')),
  deal_id uuid REFERENCES public.deals(id),
  message_count integer NOT NULL DEFAULT 0,
  last_message_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_agent_registry_type ON public.agent_registry(agent_type);
CREATE INDEX idx_agent_messages_user_id ON public.agent_messages(user_id);
CREATE INDEX idx_agent_messages_thread_id ON public.agent_messages(thread_id);
CREATE INDEX idx_agent_messages_status ON public.agent_messages(status);
CREATE INDEX idx_agent_messages_direction ON public.agent_messages(direction);
CREATE INDEX idx_agent_conversations_user_id ON public.agent_conversations(user_id);
CREATE INDEX idx_agent_conversations_status ON public.agent_conversations(status);

-- RLS
ALTER TABLE public.agent_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_conversations ENABLE ROW LEVEL SECURITY;

-- Agent registry is readable by all authenticated users
CREATE POLICY "Authenticated users can view agent registry"
  ON public.agent_registry FOR SELECT
  USING (auth.role() = 'authenticated');

-- Agent messages: users can only see their own
CREATE POLICY "Users can view own agent messages"
  ON public.agent_messages FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own agent messages"
  ON public.agent_messages FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own agent messages"
  ON public.agent_messages FOR UPDATE
  USING (user_id = auth.uid());

-- Agent conversations: users can only see their own
CREATE POLICY "Users can view own agent conversations"
  ON public.agent_conversations FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own agent conversations"
  ON public.agent_conversations FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own agent conversations"
  ON public.agent_conversations FOR UPDATE
  USING (user_id = auth.uid());

-- Service role policy for inbound webhook (needs to write messages for any user)
-- The API route will use the service role key for inbound agent messages
CREATE POLICY "Service role can manage agent messages"
  ON public.agent_messages FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Service role can manage agent conversations"
  ON public.agent_conversations FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Service role can manage agent registry"
  ON public.agent_registry FOR ALL
  USING (auth.role() = 'service_role');
