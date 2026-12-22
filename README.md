# Nossas Finanças

App de finanças pessoais e da casa para a Thaís e o Rômulo. Funciona no navegador do celular e do computador e pode ser instalado na tela inicial ("Adicionar à tela de início").

- **3 perfis**: Thaís (rosa), Rômulo (azul) e Nossa Casa (verde). Os perfis pessoais têm PIN e são criptografados no próprio aparelho com esse PIN (AES-GCM); nem o servidor consegue ler.
- Dashboard, extrato com logos das lojas, cartões com fatura (respeita o fechamento), gastos fixos com status pago/pendente e financiamento (parcela n/total), caixinhas, gráficos (rosca, orçado × realizado, evolução 12 meses, contribuição do casal).
- **Divisão proporcional à renda**: cada perfil pessoal publica só o total de renda que entra na divisão; o app calcula a cota e registra o repasse como saída no pessoal e entrada na casa.
- **Lançamento por voz** (reconhecimento de fala do navegador em pt-BR) e **parcelamento automático**.
- **Relatório A4** para imprimir, salvar em PDF ou compartilhar.

## Como funciona por dentro

Site estático (HTML, CSS e JavaScript puros, sem build). Os dados ficam no aparelho e são sincronizados com o Supabase pelas funções `fc_get` e `fc_put` (veja `supabase/schema.sql`). O endereço do Supabase e a chave pública ficam em `config.js`; o código da casa, que dá acesso aos dados, fica só nos aparelhos de vocês e é passado pelo link de convite.

## Configurar

1. No Supabase, abra **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**.
2. Preencha `config.js` com a Project URL e a chave `anon public`.
3. Abra o app, vá em **Perfil e ajustes → Criar a nossa casa online** e envie o link de convite para o outro celular.
4. Para os comprovantes (fotos e PDFs) aparecerem nos dois celulares, rode também `supabase/comprovantes.sql` no SQL Editor (já incluído no `schema.sql` para instalações novas).
