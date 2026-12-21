# MORADIA FINDER

Painel responsivo para registrar, comparar e acompanhar anúncios reais de imóveis em Piracaia e região.

## Executar

```powershell
npm.cmd install
npm.cmd run dev
```

## Supabase

Execute `supabase.sql` no SQL Editor do projeto Supabase.

Na Vercel, acesse **Settings > Environment Variables** e cadastre:

- `VITE_SUPABASE_URL`: URL do projeto Supabase.
- `VITE_SUPABASE_ANON_KEY`: chave publicável/anon do projeto Supabase.

Para execução local, copie `.env.example` para `.env` e preencha as duas variáveis.

## Busca real de imóveis

A busca automática utiliza uma Edge Function do Supabase com SerpAPI. Configure no Supabase:

```text
SERPAPI_API_KEY=chave_serpapi
```

Depois faça deploy da função:

```powershell
npx supabase functions deploy search-properties
npx supabase secrets set SERPAPI_API_KEY=sua_chave
```

Sem essa credencial, o sistema informa que a busca automática não está disponível e oferece links externos diretos. Não são exibidos anúncios fictícios.

## Qualidade dos dados

- Nenhum anúncio fictício é exibido como real.
- Dados ausentes aparecem como "Não informado".
- Os links externos devem ser usados conforme os termos de cada plataforma.
- Credenciais secretas nunca devem ser colocadas no frontend.
