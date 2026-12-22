-- jobs; the semicolon here is not a statement end
CREATE TABLE jobs (id TEXT PRIMARY KEY, state TEXT NOT NULL DEFAULT 'a;b');
CREATE TABLE job_log (id TEXT NOT NULL);
