# Relatório de Auditoria — MORADIA FINDER

Data: 21/12/2026
Versão revisada: commit `8cb194e`

## Resumo executivo

O projeto possui uma interface funcional de demonstração operacional, com cadastro manual persistido no navegador, filtros, favoritos da sessão, detalhes de imóveis e exportação real em XLSX, PDF, CSV e JSON.

A aplicação ainda não está integrada integralmente ao Supabase e não possui autenticação, pesquisa externa real, mapa interativo real, comparador completo, monitoramento ou notificações persistentes.

O build de produção e o lint estão aprovados. Foi encontrada uma vulnerabilidade conhecida em uma dependência de exportação Excel e uma falha de segurança no schema do Supabase.

## Inventário de funcionalidades

| Área | Estado | Evidência |
|---|---|---|
| Dashboard | Implementado parcialmente | Estatísticas locais e busca rápida |
| Login | Não implementado | Não há página ou fluxo Supabase Auth |
| Cadastro | Não implementado | Não há página ou fluxo Supabase Auth |
| Recuperação de senha | Não implementado | Não há fluxo de autenticação |
| Busca | Implementado parcialmente | Filtros locais por texto, cidade, custo e quartos |
| Resultados | Implementado | Cards com classificação e ordenação |
| Detalhes | Implementado parcialmente | Modal com custos, fonte e remoção |
| Filtros | Implementado parcialmente | Faltam distância, garagens, animais e garantias |
| Favoritos | Implementado parcialmente | Estado em memória, não persistido no Supabase |
| Exportação XLSX | Implementado | Geração com SheetJS |
| Exportação PDF | Implementado | Geração com jsPDF |
| Exportação CSV | Implementado | Download real com codificação UTF-8 |
| Exportação JSON | Implementado | Backup estruturado dos campos selecionados |
| Campos personalizados | Implementado | Seleção e reordenação |
| Modelos de exportação | Implementado parcialmente | Persistidos no navegador |
| Prévia | Implementado | Até quatro registros e seis campos |
| Histórico de exportações | Implementado parcialmente | Persistido no navegador, não no Supabase |
| Banco Supabase | Schema preparado | SQL executável ainda não comprovado no projeto |
| RLS | Implementado parcialmente | `integrations` não possui RLS |
| Mapa | Placeholder | Não há coordenadas nem pins |
| Comparador | Não implementado | Não existe página |
| Alertas | Não implementado | Não há monitoramento ou notificações |
| Conectores de anúncios | Não implementados | Apenas links externos de pesquisa |
| Duplicados | Não implementado | Não há agrupamento de fontes |
| Monitoramento automático | Não implementado | Não há agendamento |
| Deploy Vercel | Pendente de configuração | Variáveis ainda precisam ser cadastradas |

## Segurança

| # | Severidade | Arquivo | Linha | Vulnerabilidade | Confiança |
|---|------------|---------|-------|-----------------|------------|
| 1 | 🟠 HIGH | [supabase.sql](/C:/Users/kauaa/OneDrive/Área%20de%20Trabalho/moradia%20finder/supabase.sql:106) | 106-111 | A tabela `integrations` não possui RLS ou políticas de acesso. | 9/10 |
| 2 | 🟠 HIGH | [package.json](/C:/Users/kauaa/OneDrive/Área%20de%20Trabalho/moradia%20finder/package.json) | 8 | A dependência `xlsx` possui vulnerabilidades conhecidas de Prototype Pollution e ReDoS. | 9/10 |

### Ações de segurança recomendadas

1. Habilitar RLS na tabela `integrations` e negar acesso aos papéis públicos.
2. Mantener segredos somente em funções, Vault ou variáveis privadas do backend.
3. Substituir `xlsx` por uma biblioteca sem vulnerabilidades conhecidas ou remover a exportação XLSX até a substituição.
4. Não incluir a chave `service_role` em código frontend.
5. Validar links informados pelo usuário antes de abrir novas abas.

## Qualidade e build

| Verificação | Resultado |
|---|---|
| `npm run lint` | Aprovado |
| `npm run build` | Aprovado |
| TypeScript | Sem erros encontrados |
| Servidor local Vite | Responde HTTP 200 em `127.0.0.1:5173` |
| Navegação visual básica | Aprovada |
| Página Minhas exportações | Renderiza estado vazio corretamente |

O bundle principal excedeu 500 kB após minificação. Isso é causado principalmente pelo PDF e pelas bibliotecas de exportação e recomenda code splitting antes do deploy em produção.

## Problemas funcionais encontrados

### Prioridade alta

1. O banco Supabase não está conectado ao fluxo principal da interface.
2. Dados de imóveis, favoritos e exportações estão apenas no navegador.
3. Não há autenticação ou isolamento real por usuário.
4. IPTU, condomínio, caução e outros valores desconhecidos podem ser convertidos para zero no cadastro.
5. Não há confirmação de disponibilidade dos anúncios.
6. Não há pesquisa automática ou multifonte.

### Prioridade média

1. O mapa não apresenta coordenadas ou imóveis reais.
2. Os detalhes não exibem todas as garantias solicitadas.
3. Favoritos não são persistidos após troca de usuário ou banco.
4. Alguns campos solicitados não são modelados no formulário ou na exportação.
5. O histórico não oferece geração novamente do arquivo.
6. Não há testes automatizados.

### Prioridade baixa

1. A combinação de várias bibliotecas PDF gera chunks grandes.
2. Falta uma página de perfil dedicada.
3. Faltam estados de carregamento e mensagens de erro consistentes.
4. O nome `STORAGE_KEY` mistura dados locais com possíveis dados Supabase.

## Qualidade dos dados

Os dados do projeto seguem a regra de não inventar anúncios. O estado inicial não cria imóveis fictícios e identifica dados ausentes em várias visualizações.

Ponto de correção necessário: campos financeiros desconhecidos precisam permanecer como `null` ou `not_informed`, não como zero. O número zero é financeiramente diferente de um valor não informado.

## Cobertura solicitada

### Implementada

- Dashboard.
- Busca e filtros básicos.
- Resultados em cards.
- Detalhes em modal.
- Favoritos em memória.
- Exportação XLSX, PDF, CSV e JSON.
- Personalização de campos.
- Prévia.
- Histórico local.
- Schema Supabase inicial.
- RLS em tabelas do usuário.

### Parcial

- Mapa.
- Modelos de exportação.
- Integração Supabase.
- Responsividade.
- Cadastro manual de anúncios.

### Não implementada

- Landing page pública dedicada.
- Login e cadastro.
- Recuperação de senha.
- Perfil.
- Comparador.
- Alertas.
- Pesquisa real em plataformas.
- Monitoramento automático.
- Detecção de duplicados.
- Integração completa com Edge Functions.
- Publicação real no Supabase.
- Testes automatizados de interface e banco.

## Plano recomendado de conclusão

1. Corrigir RLS da tabela `integrations`.
2. Substituir ou remover `xlsx`.
3. Ajustar tipos financeiros para diferenciar valores ausentes de zero.
4. Implementar autenticação Supabase.
5. Conectar propriedades, preços, imagens, fontes e favoritos às tabelas.
6. Persistir exportações no Supabase.
7. Implementar o mapa com coordenadas reais ou localização aproximada.
8. Implementar comparador, alertas e histórico de contatos.
9. Criar conectores oficiais ou importação manual assistida.
10. Adicionar testes unitários, integração e navegador.
11. Fazer code splitting das bibliotecas de PDF e Excel.
12. Executar uma nova auditoria após cada fase.

## Conclusão

A base visual e os principais módulos locais estão operacionais e compilam corretamente. A plataforma ainda não deve ser considerada completa para uso real com dados compartilhados entre usuários: autenticação, banco persistente, pesquisa multifonte e monitoramento permanecem pendentes.

## Atualização definitiva após correções

As seguintes correções foram adicionadas após a auditoria inicial:

- RLS explícita e revogação de acesso público para `public.integrations`, com migração versionada.
- Dependência vulnerável `xlsx` removida e substituída por `write-excel-file`, sem vulnerabilidades no audit atual.
- Valores financeiros desconhecidos preservados como `null`.
- Testes Vitest para custos mensais, entrada e classificação financeira.
- Modal real de cadastro, login, recuperação e logout do Supabase Auth.
- Persistência preparada para propriedades, favoritos e exportações no Supabase.
- Comparador funcional para até cinco imóveis.
- Estrutura de alertas persistida localmente com remoção e criação.
- Migrações de trigger de perfil e restrições financeiras/geométricas.

## Correção da busca real

Causa exata: o formulário chamava apenas `setActivePage('Resultados')`. Não existia serviço externo, Edge Function ou variável de integração no fluxo.

Implementado:

- Edge Function `search-properties` consultando SerpAPI no backend.
- Limite por cidade, orçamento e quartos.
- Diagnóstico por fonte, tempo, quantidade e falha.
- Links diretos para fontes externas que não possuem integração ativa.
- Tratamento explícito de Supabase não configurado.
- Detecção básica de duplicados por URL e título.
- Persistência da pesquisa no Supabase quando há sessão.
- Estado de carregamento e mensagem distinta para ausência de resultados.

Fontes previstas na Edge Function:

- OLX
- Viva Real
- ZAP Imóveis
- QuintoAndar
- Imovelweb
- Chaves na Mão
- Mercado Livre Imóveis

A integração não foi declarada como funcional sem credencial. É necessário configurar `SERPAPI_API_KEY` como segredo no Supabase e fazer deploy da função.

Testes desta correção:

- 6 testes Vitest aprovados.
- Build aprovado.
- Interface testada com Supabase ausente: mostrou erro claro e não exibiu anúncios fictícios.
- Nenhum anúncio real foi contabilizado sem backend configurado.

## Validação real da SerpAPI em 21/12/2026

### Evidências verificadas

- A Edge Function `search-properties` está publicada e ativa no projeto `vewgkucoyjedlkvyeghg`.
- O endpoint requer autenticação JWT e respondeu corretamente ao usar a chave publishable.
- O segredo `SERPAPI_API_KEY` está registrado no projeto.
- A chamada real foi enviada com Piracaia, seis cidades configuradas, limite de R$ 1.000 e mínimo de um quarto.
- Todas as fontes retornaram indisponíveis antes da consulta SerpAPI porque o valor secreto ainda não passou na validação da função.
- Anúncios reais encontrados: 0.
- Links individuais validados: 0.
- Persistência de anúncios reais: não executada porque não houve resultados validados.
- O diagnóstico de interface mostrou fonte, quantidade, tempo e erro.

### Causa atual

O segredo usado no projeto não contém uma chave SerpAPI válida reconhecida pelo conector. A função detecta placeholder ou formato inválido e não envia a chamada externa.

### Correções aplicadas neste teste

- Validação explícita do segredo antes da chamada.
- Rejeição de páginas genéricas de pesquisa como anúncios individuais.
- Diagnóstico específico para HTTP 401 da SerpAPI.
- Persistência preparada para os resultados reais válidos.
- Configuração pública local do Supabase criada sem chaves privadas.

Validações concluídas:

- `npm run test`: 5 testes aprovados.
- `npm run lint`: aprovado.
- `npm run build`: aprovado.
- `npm audit --omit=dev`: zero vulnerabilidades.
- Servidor Vite local: HTTP 200.
