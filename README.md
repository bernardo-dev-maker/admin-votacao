# RRPL Admin · Painel Administrativo

Painel de administração do sistema de votação da **Liga de Rompimento (RRPL)**.

## 🎯 O que faz

- **Dashboard** com KPIs em tempo real (receita, tokens, votos, caixas ativos)
- **Eventos** — criar, ativar, encerrar batalhas
- **Gladiadores** — adicionar com foto (upload direto para Cloudinary)
- **Usuários** — gerir contas (Admin, Caixa, Plataforma)
- **Limites** — definir teto diário de emissão de tokens por caixa
- **Financeiro** — relatórios diários, mensais e por evento
- **Auditoria** — busca de tokens com cadeia de custódia completa

## ⚡ Tempo real

O placar de votação atualiza automaticamente via **SignalR** (WebSocket), sem precisar de recarregar a página.

## 🛠️ Stack

| Camada | Tecnologia |
|---|---|
| Frontend | TypeScript + Vite + TailwindCSS |
| Comunicação | REST API + SignalR |
| Backend | .NET 10 (API separada) |
| Upload de imagens | Cloudinary |

## 🚀 Como correr localmente

```bash
npm install
npm run dev


O painel fica disponível em http://localhost:5176.

🔗 Repositórios relacionados
API (backend)

App Eleitor

App Caixa

App Urna

📌 Estado do projeto
Em desenvolvimento ativo. Pronto para demonstração e testes de carga.


---

## 🎯 O que este README tem

| Secção | Porquê |
|---|---|
| **Título + descrição** | Primeira coisa que alguém vê |
| **O que faz** | Lista rápida das funcionalidades |
| **Tempo real** | Destaca o SignalR (diferencial técnico) |
| **Stack** | Mostra a arquitetura em 1 olhada |
| **Como correr** | Qualquer pessoa consegue replicar |
| **Repos relacionados** | Liga os 5 projetos entre si |
| **Estado** | Deixa claro que é um projeto em andamento |

---

## 📋 Como aplicar

### Se escolheres a Opção A (pela web):

1. Clica em **"Add a README"** no GitHub
2. Cola o conteúdo
3. Clica em **"Commit changes"** → **"Commit changes"** outra vez
4. Fecha a página

### Se preferires a Opção B (local):

No PowerShell, na pasta do Admin:

```powershell
cd C:\Users\berna\source\repos\VotingSystem.Frontend\admin
notepad README.md
