# ☁️ Nuvio — Gerenciador de Tarefas na Nuvem

> Arquitetura de sistemas distribuídos com 4 nós independentes na nuvem — 100% no free tier.

---

## O que é o Nuvio?

O **Nuvio** é um gerenciador de tarefas web com arquitetura distribuída real.
Cada função do sistema roda em um serviço de nuvem independente, demonstrando
na prática os conceitos de sistemas distribuídos.

---

## ☁️ Arquitetura distribuída

```
Browser
  └─► Railway (Flask + Gunicorn) ──► Supabase (PostgreSQL)  — dados
                                 ──► Upstash Redis           — sessões
                                 ──► Cloudinary CDN          — arquivos
```

| Nó | Serviço | Responsabilidade | Free tier |
|----|---------|-----------------|-----------|
| Computação | Railway | Flask + Gunicorn (API REST) | 500h/mês |
| Persistência | Supabase | PostgreSQL (usuários + tarefas) | 500 MB |
| Cache/Sessão | Upstash Redis | Sessões distribuídas | 10k req/dia |
| Storage/CDN | Cloudinary | Upload e CDN de avatares | 25 GB |

---

## 🚀 Como rodar localmente

```bash
git clone https://github.com/<seu-usuario>/nuvio.git
cd nuvio

python -m venv venv
source venv/bin/activate    # Windows: venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env
# Edite o .env com suas credenciais dos serviços

python -c "from database import init_db; init_db()"
python app.py
# Acesse: http://localhost:5000
```

---

## 🌐 Deploy no Railway (site ao vivo)

1. Acesse [railway.app](https://railway.app) → **Login with GitHub**
2. **New Project → Deploy from GitHub repo** → selecione `nuvio`
3. Vá em **Variables** e adicione as variáveis do `.env.example`
4. O Railway detecta o `Procfile` e faz o deploy automaticamente
5. Seu site estará em: `https://nuvio-xxx.railway.app`

---

## 🔌 API REST

| Método | Rota | Descrição |
|--------|------|-----------|
| `POST` | `/api/auth/register` | Cadastro |
| `POST` | `/api/auth/login` | Login |
| `POST` | `/api/auth/logout` | Logout |
| `GET`  | `/api/auth/me` | Usuário logado |
| `POST` | `/api/auth/avatar` | Upload avatar (Cloudinary) |
| `GET`  | `/api/tasks` | Listar tarefas |
| `POST` | `/api/tasks` | Criar tarefa |
| `PUT`  | `/api/tasks/<id>` | Atualizar tarefa |
| `DELETE` | `/api/tasks/<id>` | Excluir tarefa |
| `GET`  | `/api/stats` | Estatísticas |
| `GET`  | `/health` | Health check |

---

## ✅ Funcionalidades

- [x] Cadastro e login com senha SHA-256
- [x] Sessões no Upstash Redis
- [x] CRUD completo de tarefas
- [x] Categorias, prioridades e prazos
- [x] Vista lista, Kanban e estatísticas
- [x] Gráficos com Chart.js
- [x] Upload de avatar no Cloudinary
- [x] Alertas de prazo automáticos
- [x] Design responsivo
- [x] Health check para o Railway

---

## 📁 Estrutura do projeto

```
nuvio/
├── app.py           # Servidor Flask — rotas da API
├── database.py      # Nó: Supabase PostgreSQL
├── cache.py         # Nó: Upstash Redis
├── storage.py       # Nó: Cloudinary CDN
├── Procfile         # Railway: gunicorn app:app
├── runtime.txt      # Python 3.11
├── requirements.txt
├── .env.example     # Variáveis de ambiente
├── templates/
│   ├── landing.html # Página inicial pública
│   ├── auth.html    # Login / cadastro
│   └── app.html     # Dashboard (protegido)
└── static/
    ├── css/style.css
    └── js/app.js
```

---

## 👤 Autor

**[Seu Nome]** — Curso de Análise e Desenvolvimento de Sistemas
Disciplina: Sistemas Distribuídos / Desenvolvimento Web

## 📄 Licença

MIT License
