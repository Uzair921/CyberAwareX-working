--
-- PostgreSQL database dump
--

\restrict O5s9anm02s3ybofgU71uvslca4kKuKPQMrpKHV5965YL2jH9ClhKfhy2AlAinA7

-- Dumped from database version 17.10 (Ubuntu 17.10-0ubuntu0.25.10.1)
-- Dumped by pg_dump version 17.10 (Ubuntu 17.10-0ubuntu0.25.10.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: cyberuser
--

-- *not* creating schema, since initdb creates it


ALTER SCHEMA public OWNER TO cyberuser;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: departments; Type: TABLE; Schema: public; Owner: cyberuser
--

CREATE TABLE public.departments (
    id character varying NOT NULL,
    name character varying NOT NULL,
    organization_id character varying
);


ALTER TABLE public.departments OWNER TO cyberuser;

--
-- Name: organizations; Type: TABLE; Schema: public; Owner: cyberuser
--

CREATE TABLE public.organizations (
    id character varying NOT NULL,
    name character varying NOT NULL,
    domain character varying,
    industry character varying,
    is_active boolean
);


ALTER TABLE public.organizations OWNER TO cyberuser;

--
-- Name: users; Type: TABLE; Schema: public; Owner: cyberuser
--

CREATE TABLE public.users (
    id character varying NOT NULL,
    full_name character varying NOT NULL,
    email character varying NOT NULL,
    username character varying NOT NULL,
    hashed_password character varying NOT NULL,
    role character varying,
    is_active boolean,
    organization_id character varying,
    department_id character varying
);


ALTER TABLE public.users OWNER TO cyberuser;

--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: cyberuser
--

COPY public.departments (id, name, organization_id) FROM stdin;
\.


--
-- Data for Name: organizations; Type: TABLE DATA; Schema: public; Owner: cyberuser
--

COPY public.organizations (id, name, domain, industry, is_active) FROM stdin;
24912a53-d481-4edf-9b69-ed8b844fa342	test	test@.com	Banking	t
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: cyberuser
--

COPY public.users (id, full_name, email, username, hashed_password, role, is_active, organization_id, department_id) FROM stdin;
dfec5100-06d3-488a-bb7c-1f7602a39e09	Super Admin	admin@cyberawarex.com	superadmin	$2b$12$ODdfLQvBUh0SE6YuNK4BC.vmAXEOqlAoclqyFhPmhO01IjRFwLLU.	super_admin	t	\N	\N
\.


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_name_key; Type: CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_name_key UNIQUE (name);


--
-- Name: organizations organizations_pkey; Type: CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: departments departments_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: users users_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: users users_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: cyberuser
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- PostgreSQL database dump complete
--

\unrestrict O5s9anm02s3ybofgU71uvslca4kKuKPQMrpKHV5965YL2jH9ClhKfhy2AlAinA7

