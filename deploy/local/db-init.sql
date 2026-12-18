-- Rôle applicatif dédié : jamais le superutilisateur, sinon la Row Level Security est contournée.
CREATE ROLE lignee LOGIN PASSWORD 'lignee' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE DATABASE lignee OWNER lignee;
CREATE DATABASE lignee_test OWNER lignee;
