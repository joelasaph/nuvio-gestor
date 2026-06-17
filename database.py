import os
import psycopg2
import psycopg2.extras
from flask import g

SQL_USERS = (
    "CREATE TABLE IF NOT EXISTS users ("
    "id SERIAL PRIMARY KEY,"
    "nome TEXT NOT NULL,"
    "email TEXT NOT NULL UNIQUE,"
    "senha_hash TEXT NOT NULL,"
    "avatar_url TEXT DEFAULT NULL,"
    "created_at TIMESTAMPTZ DEFAULT NOW()"
    ")"
)

SQL_TASKS = (
    "CREATE TABLE IF NOT EXISTS tasks ("
    "id SERIAL PRIMARY KEY,"
    "user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,"
    "titulo TEXT NOT NULL,"
    "descricao TEXT DEFAULT '',"
    "categoria TEXT DEFAULT 'outro' CHECK(categoria IN ('trabalho','estudo','pessoal','saude','outro')),"
    "prioridade TEXT DEFAULT 'media' CHECK(prioridade IN ('baixa','media','alta')),"
    "prazo DATE DEFAULT NULL,"
    "concluida BOOLEAN DEFAULT FALSE,"
    "created_at TIMESTAMPTZ DEFAULT NOW()"
    ")"
)

SQL_INDEX = "CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id)"


def get_db():
    db = getattr(g, "_db", None)
    if db is None or db.closed:
        db = g._db = psycopg2.connect(
            os.environ["DATABASE_URL"],
            sslmode="require",
            cursor_factory=psycopg2.extras.RealDictCursor,
        )
    return db


def close_db(e=None):
    db = getattr(g, "_db", None)
    if db and not db.closed:
        db.close()


def init_db():
    conn = psycopg2.connect(os.environ["DATABASE_URL"], sslmode="require")
    cur  = conn.cursor()
    cur.execute(SQL_USERS)
    cur.execute(SQL_TASKS)
    cur.execute(SQL_INDEX)
    conn.commit()
    cur.close()
    conn.close()


def register_teardown(app):
    app.teardown_appcontext(close_db)
