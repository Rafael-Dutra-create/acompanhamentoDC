# AcompanhamentoDC 🏛️📱

[![Status](https://img.shields.io/badge/status-em%20desenvolvimento-yellow)](https://github.com/Rafael-Dutra-create/acompanhamentoDC)
[![React Native](https://img.shields.io/badge/React%20Native-Expo-blue)](https://reactnative.dev/)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

## 🌟 Descrição do Projeto
**AcompanhamentoDC** é um aplicativo mobile desenvolvido para **advogados autônomos** acompanharem seus clientes e processos jurídicos de forma prática e organizada.  
O sistema permite **cadastrar clientes, registrar processos, acompanhar andamentos processuais e enviar notificações**, oferecendo mais transparência e eficiência no atendimento.

---

## 🚀 Funcionalidades
- Cadastro de clientes e processos jurídicos
- Registro e atualização de andamentos processuais
- Visualização rápida do status de cada processo
- Notificações automáticas (planejado)
- Interface intuitiva e acessível em dispositivos Android

---

## 🛠 Tecnologias Utilizadas
- **Front-end:** React Native com Expo CLI
- **Back-end:** Node.js (API Routes do Expo)
- **Banco de Dados:** PostgreSQL ou SQLite
- **Hospedagem da API:** Web (Vercel, Render ou Heroku)
- **Controle de versão:** GitHub

## 🧪 Testes

```bash
npm run teste                     # tudo: código, API e telas
npm run teste -- telas            # só as telas
npm run teste -- telas conversa   # só as telas de um arquivo
npm run teste -- api              # só a API
```

Precisa do Docker e do projeto da API em `../../acompanhamentoDC-api` (ou na pasta indicada em `API_DIR`).

Os testes sobem um banco e uma API só para eles e apagam tudo no fim. O Asaas, o e-mail e o push são simulados: nada é cobrado nem enviado. Teste pulado conta como falha.

O resultado fica em `testes/resultado`. Quando uma tela falha, abra `testes/resultado/relatorio/index.html` para ver a imagem e o passo a passo.
