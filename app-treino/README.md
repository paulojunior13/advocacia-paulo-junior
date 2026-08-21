# MeuTreino — Controle de Musculação

App web (HTML/CSS/JS puro, sem dependências externas) para controle de treino de musculação, progressão de carga e medidas corporais. Todos os dados ficam salvos no próprio navegador (`localStorage`) — não há servidor nem banco de dados.

## Funcionalidades

- **Exercícios** — biblioteca de exercícios organizados por grupo muscular (já vem com 20 exercícios comuns cadastrados).
- **Fichas de treino** — monte rotinas (ex: Treino A, B, C) com séries/repetições alvo por exercício.
- **Registrar treino** — log diário de séries com carga (kg) e repetições, com sugestão automática da última carga usada em cada exercício.
- **Progressão de carga** — gráfico e histórico da evolução de carga máxima por exercício, com destaque de recorde pessoal (PR).
- **Medidas corporais** — peso, peito, cintura, quadril, braço, coxa e panturrilha, com gráfico de evolução por métrica.
- **Backup** — exportar/importar todos os dados em um arquivo `.json` (ícone de engrenagem no topo).

## Como usar

Basta abrir `index.html` em um navegador — não precisa de instalação, build ou internet (exceto para carregar a fonte do Google Fonts, opcional).

Para publicar como site estático (ex: GitHub Pages), aponte para esta pasta (`app-treino/`).

## Estrutura

- `index.html` — estrutura da página e navegação por abas
- `style.css` — tema visual (mobile-first, modo escuro)
- `app.js` — toda a lógica: estado, persistência em `localStorage`, renderização das telas e gráficos SVG
