--
-- PostgreSQL database dump
--

\restrict Wwd4aah2uDHQd06TTb3DZJQNFnqDJMTfRSJQVFCzDaqwIgIPnFRJsYCEwUdzpJ9

-- Dumped from database version 16.15 (Debian 16.15-1.pgdg13+2)
-- Dumped by pg_dump version 16.15 (Debian 16.15-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: EXTENSION btree_gist; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION btree_gist IS 'support for indexing common datatypes in GiST';


--
-- Name: sessoes_calc_fim(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sessoes_calc_fim() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.data_hora_fim := NEW.data_hora + (NEW.duracao_minutos * interval '1 minute');
    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: anamnese_respostas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.anamnese_respostas (
    id integer NOT NULL,
    paciente_id integer NOT NULL,
    token character varying(64) NOT NULL,
    tipo_formulario character varying(10) NOT NULL,
    respostas jsonb,
    enviado_em timestamp with time zone DEFAULT now() NOT NULL,
    respondido_em timestamp with time zone,
    CONSTRAINT anamnese_respostas_tipo_formulario_check CHECK (((tipo_formulario)::text = ANY ((ARRAY['adulto'::character varying, 'infantil'::character varying])::text[])))
);


--
-- Name: anamnese_respostas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.anamnese_respostas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: anamnese_respostas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.anamnese_respostas_id_seq OWNED BY public.anamnese_respostas.id;


--
-- Name: bloqueios_horario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bloqueios_horario (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    local_id integer,
    data_inicio timestamp with time zone NOT NULL,
    data_fim timestamp with time zone NOT NULL,
    motivo character varying(255),
    google_event_id character varying(255),
    icloud_event_uid character varying(255),
    provavel_paciente_nome character varying(255),
    criado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bloqueios_horario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bloqueios_horario_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bloqueios_horario_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bloqueios_horario_id_seq OWNED BY public.bloqueios_horario.id;


--
-- Name: bot_conversas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bot_conversas (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    telefone_paciente character varying(20) NOT NULL,
    nome_whatsapp character varying(100),
    historico jsonb DEFAULT '[]'::jsonb NOT NULL,
    atualizado_em timestamp with time zone DEFAULT now() NOT NULL,
    nudge_enviado boolean DEFAULT false NOT NULL
);


--
-- Name: bot_conversas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bot_conversas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bot_conversas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bot_conversas_id_seq OWNED BY public.bot_conversas.id;


--
-- Name: conversas_escalonadas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversas_escalonadas (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    paciente_id integer,
    telefone_paciente character varying(20),
    previa_conversa text NOT NULL,
    motivo character varying(30) NOT NULL,
    resolvido boolean DEFAULT false NOT NULL,
    notificado_em timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT conversas_escalonadas_motivo_check CHECK (((motivo)::text = ANY ((ARRAY['crise'::character varying, 'fora_do_escopo'::character varying, 'pedido_especial'::character varying])::text[])))
);


--
-- Name: conversas_escalonadas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.conversas_escalonadas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: conversas_escalonadas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.conversas_escalonadas_id_seq OWNED BY public.conversas_escalonadas.id;


--
-- Name: google_conexoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.google_conexoes (
    profissional_id integer NOT NULL,
    refresh_token text NOT NULL,
    access_token text,
    access_token_expira_em timestamp with time zone,
    calendar_id character varying(255) DEFAULT 'primary'::character varying NOT NULL,
    sync_token text,
    conectado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: icloud_conexoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.icloud_conexoes (
    profissional_id integer NOT NULL,
    apple_id character varying(255) NOT NULL,
    senha_app text NOT NULL,
    calendar_url text,
    sync_token text,
    conectado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: laudos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.laudos (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    paciente_id integer NOT NULL,
    nome character varying(255) NOT NULL,
    url text NOT NULL,
    tamanho_bytes integer,
    criado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: laudos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.laudos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: laudos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.laudos_id_seq OWNED BY public.laudos.id;


--
-- Name: lista_espera; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lista_espera (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    local_id integer NOT NULL,
    paciente_telefone character varying(20) NOT NULL,
    paciente_nome character varying(150) NOT NULL,
    periodo_preferido character varying(10) DEFAULT 'qualquer'::character varying NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    atendido_em timestamp with time zone,
    CONSTRAINT lista_espera_periodo_preferido_check CHECK (((periodo_preferido)::text = ANY ((ARRAY['manha'::character varying, 'tarde'::character varying, 'qualquer'::character varying])::text[])))
);


--
-- Name: lista_espera_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lista_espera_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lista_espera_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lista_espera_id_seq OWNED BY public.lista_espera.id;


--
-- Name: locais; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.locais (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    nome character varying(100) NOT NULL,
    endereco text,
    criado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: locais_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.locais_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: locais_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.locais_id_seq OWNED BY public.locais.id;


--
-- Name: pacientes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pacientes (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    nome character varying(150) NOT NULL,
    telefone character varying(20) NOT NULL,
    email character varying(150),
    data_nascimento date,
    tipo_atendimento character varying(20) DEFAULT 'individual'::character varying NOT NULL,
    tipo_procedimento character varying(60),
    status character varying(20) DEFAULT 'ativo'::character varying NOT NULL,
    consentimento_lgpd boolean DEFAULT false NOT NULL,
    consentimento_lgpd_data timestamp with time zone,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    aniversario_enviado_ano integer,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    anotacoes text,
    clerk_user_id character varying,
    CONSTRAINT pacientes_status_check CHECK (((status)::text = ANY ((ARRAY['ativo'::character varying, 'inativo'::character varying])::text[]))),
    CONSTRAINT pacientes_tipo_atendimento_check CHECK (((tipo_atendimento)::text = ANY ((ARRAY['individual'::character varying, 'casal'::character varying])::text[]))),
    CONSTRAINT pacientes_tipo_procedimento_check CHECK (((tipo_procedimento)::text = ANY ((ARRAY['consulta_psicologica'::character varying, 'avaliacao_neuropsicologica'::character varying, 'plano_neurodesenvolvimento'::character varying, 'plano_casal'::character varying, 'plano_terapeutico'::character varying, 'neuromodulacao'::character varying, 'terapia'::character varying])::text[])))
);


--
-- Name: pacientes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pacientes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pacientes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pacientes_id_seq OWNED BY public.pacientes.id;


--
-- Name: plaud_gravacoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.plaud_gravacoes (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    sessao_id integer,
    transcricao text,
    resumo text,
    texto_curto text,
    titulo character varying(255),
    gravado_em timestamp with time zone,
    payload_bruto jsonb NOT NULL,
    recebido_em timestamp with time zone DEFAULT now() NOT NULL,
    vinculado_em timestamp with time zone
);


--
-- Name: plaud_gravacoes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.plaud_gravacoes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: plaud_gravacoes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.plaud_gravacoes_id_seq OWNED BY public.plaud_gravacoes.id;


--
-- Name: profissionais; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profissionais (
    id integer NOT NULL,
    nome character varying(150) NOT NULL,
    email character varying(150) NOT NULL,
    senha_hash text NOT NULL,
    whatsapp_instance character varying(100),
    valor_consulta numeric(10,2),
    nome_secretaria character varying(100),
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    plaud_webhook_token character varying(64),
    slug character varying
);


--
-- Name: profissionais_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.profissionais_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: profissionais_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.profissionais_id_seq OWNED BY public.profissionais.id;


--
-- Name: regras_horario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.regras_horario (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    local_id integer NOT NULL,
    dia_semana smallint NOT NULL,
    hora_inicio time without time zone NOT NULL,
    hora_fim time without time zone NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT regras_horario_dia_semana_check CHECK (((dia_semana >= 0) AND (dia_semana <= 6)))
);


--
-- Name: regras_horario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.regras_horario_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: regras_horario_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.regras_horario_id_seq OWNED BY public.regras_horario.id;


--
-- Name: sessoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessoes (
    id integer NOT NULL,
    profissional_id integer NOT NULL,
    paciente_id integer NOT NULL,
    local_id integer NOT NULL,
    data_hora timestamp with time zone NOT NULL,
    duracao_minutos integer DEFAULT 50 NOT NULL,
    data_hora_fim timestamp with time zone NOT NULL,
    modalidade character varying(20) DEFAULT 'presencial'::character varying NOT NULL,
    link_teleconsulta text,
    status character varying(20) DEFAULT 'confirmada'::character varying NOT NULL,
    observacoes text,
    google_event_id character varying(255),
    icloud_event_uid character varying(255),
    lembrete_enviado boolean DEFAULT false NOT NULL,
    expira_em timestamp with time zone,
    lembrete_expiracao_enviado boolean DEFAULT false NOT NULL,
    pos_consulta_enviado boolean DEFAULT false NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sessoes_modalidade_check CHECK (((modalidade)::text = ANY ((ARRAY['presencial'::character varying, 'teleconsulta'::character varying])::text[]))),
    CONSTRAINT sessoes_status_check CHECK (((status)::text = ANY ((ARRAY['confirmada'::character varying, 'reservado'::character varying, 'cancelada'::character varying, 'concluida'::character varying])::text[])))
);


--
-- Name: sessoes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sessoes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sessoes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sessoes_id_seq OWNED BY public.sessoes.id;


--
-- Name: whatsapp_mensagens_processadas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_mensagens_processadas (
    message_id character varying(255) NOT NULL,
    criado_em timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: anamnese_respostas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anamnese_respostas ALTER COLUMN id SET DEFAULT nextval('public.anamnese_respostas_id_seq'::regclass);


--
-- Name: bloqueios_horario id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueios_horario ALTER COLUMN id SET DEFAULT nextval('public.bloqueios_horario_id_seq'::regclass);


--
-- Name: bot_conversas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bot_conversas ALTER COLUMN id SET DEFAULT nextval('public.bot_conversas_id_seq'::regclass);


--
-- Name: conversas_escalonadas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversas_escalonadas ALTER COLUMN id SET DEFAULT nextval('public.conversas_escalonadas_id_seq'::regclass);


--
-- Name: laudos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.laudos ALTER COLUMN id SET DEFAULT nextval('public.laudos_id_seq'::regclass);


--
-- Name: lista_espera id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lista_espera ALTER COLUMN id SET DEFAULT nextval('public.lista_espera_id_seq'::regclass);


--
-- Name: locais id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.locais ALTER COLUMN id SET DEFAULT nextval('public.locais_id_seq'::regclass);


--
-- Name: pacientes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pacientes ALTER COLUMN id SET DEFAULT nextval('public.pacientes_id_seq'::regclass);


--
-- Name: plaud_gravacoes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plaud_gravacoes ALTER COLUMN id SET DEFAULT nextval('public.plaud_gravacoes_id_seq'::regclass);


--
-- Name: profissionais id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profissionais ALTER COLUMN id SET DEFAULT nextval('public.profissionais_id_seq'::regclass);


--
-- Name: regras_horario id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regras_horario ALTER COLUMN id SET DEFAULT nextval('public.regras_horario_id_seq'::regclass);


--
-- Name: sessoes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessoes ALTER COLUMN id SET DEFAULT nextval('public.sessoes_id_seq'::regclass);


--
-- Name: anamnese_respostas anamnese_respostas_paciente_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anamnese_respostas
    ADD CONSTRAINT anamnese_respostas_paciente_id_key UNIQUE (paciente_id);


--
-- Name: anamnese_respostas anamnese_respostas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anamnese_respostas
    ADD CONSTRAINT anamnese_respostas_pkey PRIMARY KEY (id);


--
-- Name: anamnese_respostas anamnese_respostas_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anamnese_respostas
    ADD CONSTRAINT anamnese_respostas_token_key UNIQUE (token);


--
-- Name: bloqueios_horario bloqueios_horario_icloud_uid_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueios_horario
    ADD CONSTRAINT bloqueios_horario_icloud_uid_unique UNIQUE (profissional_id, icloud_event_uid);


--
-- Name: bloqueios_horario bloqueios_horario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueios_horario
    ADD CONSTRAINT bloqueios_horario_pkey PRIMARY KEY (id);


--
-- Name: bloqueios_horario bloqueios_horario_profissional_id_google_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueios_horario
    ADD CONSTRAINT bloqueios_horario_profissional_id_google_event_id_key UNIQUE (profissional_id, google_event_id);


--
-- Name: bloqueios_horario bloqueios_horario_profissional_id_icloud_event_uid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueios_horario
    ADD CONSTRAINT bloqueios_horario_profissional_id_icloud_event_uid_key UNIQUE (profissional_id, icloud_event_uid);


--
-- Name: bot_conversas bot_conversas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bot_conversas
    ADD CONSTRAINT bot_conversas_pkey PRIMARY KEY (id);


--
-- Name: bot_conversas bot_conversas_profissional_id_telefone_paciente_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bot_conversas
    ADD CONSTRAINT bot_conversas_profissional_id_telefone_paciente_key UNIQUE (profissional_id, telefone_paciente);


--
-- Name: conversas_escalonadas conversas_escalonadas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversas_escalonadas
    ADD CONSTRAINT conversas_escalonadas_pkey PRIMARY KEY (id);


--
-- Name: google_conexoes google_conexoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_conexoes
    ADD CONSTRAINT google_conexoes_pkey PRIMARY KEY (profissional_id);


--
-- Name: icloud_conexoes icloud_conexoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.icloud_conexoes
    ADD CONSTRAINT icloud_conexoes_pkey PRIMARY KEY (profissional_id);


--
-- Name: laudos laudos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.laudos
    ADD CONSTRAINT laudos_pkey PRIMARY KEY (id);


--
-- Name: lista_espera lista_espera_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lista_espera
    ADD CONSTRAINT lista_espera_pkey PRIMARY KEY (id);


--
-- Name: locais locais_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.locais
    ADD CONSTRAINT locais_pkey PRIMARY KEY (id);


--
-- Name: pacientes pacientes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_pkey PRIMARY KEY (id);


--
-- Name: pacientes pacientes_profissional_id_telefone_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_profissional_id_telefone_key UNIQUE (profissional_id, telefone);


--
-- Name: plaud_gravacoes plaud_gravacoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plaud_gravacoes
    ADD CONSTRAINT plaud_gravacoes_pkey PRIMARY KEY (id);


--
-- Name: profissionais profissionais_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profissionais
    ADD CONSTRAINT profissionais_email_key UNIQUE (email);


--
-- Name: profissionais profissionais_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profissionais
    ADD CONSTRAINT profissionais_pkey PRIMARY KEY (id);


--
-- Name: profissionais profissionais_plaud_webhook_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profissionais
    ADD CONSTRAINT profissionais_plaud_webhook_token_key UNIQUE (plaud_webhook_token);


--
-- Name: profissionais profissionais_whatsapp_instance_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profissionais
    ADD CONSTRAINT profissionais_whatsapp_instance_key UNIQUE (whatsapp_instance);


--
-- Name: regras_horario regras_horario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regras_horario
    ADD CONSTRAINT regras_horario_pkey PRIMARY KEY (id);


--
-- Name: sessoes sessoes_icloud_uid_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessoes
    ADD CONSTRAINT sessoes_icloud_uid_unique UNIQUE (profissional_id, icloud_event_uid);


--
-- Name: sessoes sessoes_local_id_tstzrange_excl; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessoes
    ADD CONSTRAINT sessoes_local_id_tstzrange_excl EXCLUDE USING gist (local_id WITH =, tstzrange(data_hora, data_hora_fim, '[)'::text) WITH &&) WHERE (((status)::text <> 'cancelada'::text));


--
-- Name: sessoes sessoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessoes
    ADD CONSTRAINT sessoes_pkey PRIMARY KEY (id);


--
-- Name: sessoes sessoes_profissional_id_icloud_event_uid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessoes
    ADD CONSTRAINT sessoes_profissional_id_icloud_event_uid_key UNIQUE (profissional_id, icloud_event_uid);


--
-- Name: whatsapp_mensagens_processadas whatsapp_mensagens_processadas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_mensagens_processadas
    ADD CONSTRAINT whatsapp_mensagens_processadas_pkey PRIMARY KEY (message_id);


--
-- Name: idx_locais_profissional; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_locais_profissional ON public.locais USING btree (profissional_id);


--
-- Name: idx_pacientes_profissional; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pacientes_profissional ON public.pacientes USING btree (profissional_id);


--
-- Name: idx_sessoes_data_hora; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessoes_data_hora ON public.sessoes USING btree (data_hora);


--
-- Name: idx_sessoes_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessoes_paciente ON public.sessoes USING btree (paciente_id);


--
-- Name: idx_sessoes_profissional; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessoes_profissional ON public.sessoes USING btree (profissional_id);


--
-- Name: laudos_paciente_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX laudos_paciente_idx ON public.laudos USING btree (paciente_id);


--
-- Name: pacientes_profissional_clerk_uniq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX pacientes_profissional_clerk_uniq ON public.pacientes USING btree (profissional_id, clerk_user_id) WHERE (clerk_user_id IS NOT NULL);


--
-- Name: profissionais_slug_uniq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX profissionais_slug_uniq ON public.profissionais USING btree (slug) WHERE (slug IS NOT NULL);


--
-- Name: sessoes trg_sessoes_calc_fim; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_sessoes_calc_fim BEFORE INSERT OR UPDATE ON public.sessoes FOR EACH ROW EXECUTE FUNCTION public.sessoes_calc_fim();


--
-- Name: anamnese_respostas anamnese_respostas_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anamnese_respostas
    ADD CONSTRAINT anamnese_respostas_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.pacientes(id) ON DELETE CASCADE;


--
-- Name: bloqueios_horario bloqueios_horario_local_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueios_horario
    ADD CONSTRAINT bloqueios_horario_local_id_fkey FOREIGN KEY (local_id) REFERENCES public.locais(id) ON DELETE CASCADE;


--
-- Name: bloqueios_horario bloqueios_horario_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueios_horario
    ADD CONSTRAINT bloqueios_horario_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: bot_conversas bot_conversas_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bot_conversas
    ADD CONSTRAINT bot_conversas_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: conversas_escalonadas conversas_escalonadas_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversas_escalonadas
    ADD CONSTRAINT conversas_escalonadas_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.pacientes(id) ON DELETE SET NULL;


--
-- Name: conversas_escalonadas conversas_escalonadas_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversas_escalonadas
    ADD CONSTRAINT conversas_escalonadas_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: google_conexoes google_conexoes_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_conexoes
    ADD CONSTRAINT google_conexoes_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: icloud_conexoes icloud_conexoes_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.icloud_conexoes
    ADD CONSTRAINT icloud_conexoes_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: laudos laudos_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.laudos
    ADD CONSTRAINT laudos_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.pacientes(id) ON DELETE CASCADE;


--
-- Name: laudos laudos_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.laudos
    ADD CONSTRAINT laudos_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: lista_espera lista_espera_local_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lista_espera
    ADD CONSTRAINT lista_espera_local_id_fkey FOREIGN KEY (local_id) REFERENCES public.locais(id);


--
-- Name: lista_espera lista_espera_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lista_espera
    ADD CONSTRAINT lista_espera_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: locais locais_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.locais
    ADD CONSTRAINT locais_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: pacientes pacientes_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: plaud_gravacoes plaud_gravacoes_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plaud_gravacoes
    ADD CONSTRAINT plaud_gravacoes_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: plaud_gravacoes plaud_gravacoes_sessao_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plaud_gravacoes
    ADD CONSTRAINT plaud_gravacoes_sessao_id_fkey FOREIGN KEY (sessao_id) REFERENCES public.sessoes(id) ON DELETE CASCADE;


--
-- Name: regras_horario regras_horario_local_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regras_horario
    ADD CONSTRAINT regras_horario_local_id_fkey FOREIGN KEY (local_id) REFERENCES public.locais(id) ON DELETE CASCADE;


--
-- Name: regras_horario regras_horario_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regras_horario
    ADD CONSTRAINT regras_horario_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- Name: sessoes sessoes_local_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessoes
    ADD CONSTRAINT sessoes_local_id_fkey FOREIGN KEY (local_id) REFERENCES public.locais(id);


--
-- Name: sessoes sessoes_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessoes
    ADD CONSTRAINT sessoes_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.pacientes(id) ON DELETE CASCADE;


--
-- Name: sessoes sessoes_profissional_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessoes
    ADD CONSTRAINT sessoes_profissional_id_fkey FOREIGN KEY (profissional_id) REFERENCES public.profissionais(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict Wwd4aah2uDHQd06TTb3DZJQNFnqDJMTfRSJQVFCzDaqwIgIPnFRJsYCEwUdzpJ9

