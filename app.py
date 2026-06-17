import os
import hashlib
import secrets
from functools import wraps
from flask import Flask, request, jsonify, render_template, session, redirect, url_for
from dotenv import load_dotenv

load_dotenv()

from database import get_db, init_db, register_teardown
from cache import configure_session
from storage import upload_avatar

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", secrets.token_hex(32))

configure_session(app)
register_teardown(app)


def hash_senha(s):
    return hashlib.sha256(s.encode()).hexdigest()

def logado():
    return session.get("user_id")

def requer_login(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not logado():
            return jsonify({"erro": "Não autenticado"}), 401
        return fn(*args, **kwargs)
    return wrapper


@app.route("/")
def landing():
    return render_template("landing.html")

@app.route("/app")
def dashboard():
    if not logado():
        return redirect(url_for("auth_page"))
    return render_template("app.html")

@app.route("/login")
def auth_page():
    if logado():
        return redirect(url_for("dashboard"))
    return render_template("auth.html")


@app.route("/api/auth/register", methods=["POST"])
def register():
    d     = request.get_json()
    nome  = (d.get("nome")  or "").strip()
    email = (d.get("email") or "").strip().lower()
    senha = (d.get("senha") or "").strip()

    if not nome or not email or not senha:
        return jsonify({"erro": "Todos os campos são obrigatórios"}), 400
    if "@" not in email:
        return jsonify({"erro": "E-mail inválido"}), 400
    if len(senha) < 6:
        return jsonify({"erro": "Senha deve ter pelo menos 6 caracteres"}), 400

    db  = get_db()
    cur = db.cursor()
    cur.execute("SELECT id FROM users WHERE email = %s", (email,))
    if cur.fetchone():
        return jsonify({"erro": "E-mail já cadastrado"}), 409

    cur.execute(
        "INSERT INTO users (nome, email, senha_hash) VALUES (%s,%s,%s) RETURNING *",
        (nome, email, hash_senha(senha))
    )
    user = cur.fetchone()
    db.commit()

    session["user_id"]     = user["id"]
    session["user_nome"]   = user["nome"]
    session["user_avatar"] = user.get("avatar_url") or ""
    return jsonify({"mensagem": "Cadastro realizado", "nome": user["nome"]}), 201


@app.route("/api/auth/login", methods=["POST"])
def login():
    d     = request.get_json()
    email = (d.get("email") or "").strip().lower()
    senha = (d.get("senha") or "").strip()

    if not email or not senha:
        return jsonify({"erro": "E-mail e senha são obrigatórios"}), 400

    db  = get_db()
    cur = db.cursor()
    cur.execute("SELECT * FROM users WHERE email = %s", (email,))
    user = cur.fetchone()

    if not user or user["senha_hash"] != hash_senha(senha):
        return jsonify({"erro": "E-mail ou senha incorretos"}), 401

    session["user_id"]     = user["id"]
    session["user_nome"]   = user["nome"]
    session["user_avatar"] = user.get("avatar_url") or ""
    return jsonify({"mensagem": "Login realizado", "nome": user["nome"]})


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"mensagem": "Logout realizado"})


@app.route("/api/auth/me")
def me():
    if not logado():
        return jsonify({"erro": "Não autenticado"}), 401
    return jsonify({
        "id":     session["user_id"],
        "nome":   session["user_nome"],
        "avatar": session.get("user_avatar", ""),
    })


@app.route("/api/auth/avatar", methods=["POST"])
@requer_login
def update_avatar():
    if "avatar" not in request.files:
        return jsonify({"erro": "Arquivo não enviado"}), 400
    f = request.files["avatar"]
    if not f.content_type.startswith("image/"):
        return jsonify({"erro": "Envie uma imagem"}), 400

    url = upload_avatar(f.read(), logado())
    db  = get_db()
    cur = db.cursor()
    cur.execute("UPDATE users SET avatar_url=%s WHERE id=%s", (url, logado()))
    db.commit()
    session["user_avatar"] = url
    return jsonify({"avatar_url": url})


@app.route("/api/tasks", methods=["GET"])
@requer_login
def get_tasks():
    cur = get_db().cursor()
    cur.execute("SELECT * FROM tasks WHERE user_id=%s ORDER BY created_at DESC", (logado(),))
    return jsonify([dict(r) for r in cur.fetchall()])


@app.route("/api/tasks", methods=["POST"])
@requer_login
def create_task():
    d          = request.get_json()
    titulo     = (d.get("titulo")    or "").strip()
    descricao  = (d.get("descricao") or "").strip()
    categoria  = d.get("categoria",  "outro")
    prioridade = d.get("prioridade", "media")
    prazo      = d.get("prazo") or None

    if not titulo:
        return jsonify({"erro": "Título é obrigatório"}), 400

    db  = get_db()
    cur = db.cursor()
    cur.execute(
        "INSERT INTO tasks (user_id,titulo,descricao,categoria,prioridade,prazo) VALUES (%s,%s,%s,%s,%s,%s) RETURNING *",
        (logado(), titulo, descricao, categoria, prioridade, prazo)
    )
    task = cur.fetchone()
    db.commit()
    return jsonify(dict(task)), 201


@app.route("/api/tasks/<int:tid>", methods=["PUT"])
@requer_login
def update_task(tid):
    db  = get_db()
    cur = db.cursor()
    cur.execute("SELECT * FROM tasks WHERE id=%s AND user_id=%s", (tid, logado()))
    task = cur.fetchone()
    if not task:
        return jsonify({"erro": "Tarefa não encontrada"}), 404

    d = request.get_json()
    cur.execute(
        "UPDATE tasks SET titulo=%s,descricao=%s,categoria=%s,prioridade=%s,prazo=%s,concluida=%s WHERE id=%s RETURNING *",
        (
            d.get("titulo",     task["titulo"]),
            d.get("descricao",  task["descricao"]),
            d.get("categoria",  task["categoria"]),
            d.get("prioridade", task["prioridade"]),
            d.get("prazo",      task["prazo"]),
            d.get("concluida",  task["concluida"]),
            tid,
        )
    )
    updated = cur.fetchone()
    db.commit()
    return jsonify(dict(updated))


@app.route("/api/tasks/<int:tid>", methods=["DELETE"])
@requer_login
def delete_task(tid):
    db  = get_db()
    cur = db.cursor()
    cur.execute("SELECT id FROM tasks WHERE id=%s AND user_id=%s", (tid, logado()))
    if not cur.fetchone():
        return jsonify({"erro": "Tarefa não encontrada"}), 404
    cur.execute("DELETE FROM tasks WHERE id=%s", (tid,))
    db.commit()
    return jsonify({"mensagem": "Removida com sucesso"})


@app.route("/api/stats")
@requer_login
def stats():
    cur = get_db().cursor()
    uid = logado()

    cur.execute("SELECT COUNT(*) AS n FROM tasks WHERE user_id=%s", (uid,))
    total = cur.fetchone()["n"]

    cur.execute("SELECT COUNT(*) AS n FROM tasks WHERE user_id=%s AND concluida=TRUE", (uid,))
    concluidas = cur.fetchone()["n"]

    cur.execute("SELECT COUNT(*) AS n FROM tasks WHERE user_id=%s AND concluida=FALSE AND prazo < CURRENT_DATE", (uid,))
    atrasadas = cur.fetchone()["n"]

    cur.execute("SELECT categoria, COUNT(*) AS total, SUM(concluida::int) AS concluidas FROM tasks WHERE user_id=%s GROUP BY categoria", (uid,))
    por_cat = [dict(r) for r in cur.fetchall()]

    cur.execute("SELECT prioridade, COUNT(*) AS total, SUM(concluida::int) AS concluidas FROM tasks WHERE user_id=%s GROUP BY prioridade", (uid,))
    por_prio = [dict(r) for r in cur.fetchall()]

    return jsonify({
        "total": total, "concluidas": concluidas,
        "pendentes": total - concluidas, "atrasadas": atrasadas,
        "por_categoria": por_cat, "por_prioridade": por_prio,
    })


@app.route("/health")
def health():
    try:
        get_db().cursor().execute("SELECT 1")
        db_ok = True
    except Exception:
        db_ok = False
    return jsonify({
        "status":   "ok" if db_ok else "degraded",
        "database": "supabase" if db_ok else "error",
        "session":  "upstash-redis",
        "storage":  "cloudinary",
    }), 200 if db_ok else 503


if __name__ == "__main__":
    init_db()
    app.run(debug=True)
