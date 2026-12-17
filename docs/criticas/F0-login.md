# Crítica F0: login

Ver nota, método e destino em `F0-resumo.md`. Commit avaliado `f7e61b9`.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F0-LOGIN-01 | P3 | 8, especificidade | `auth-layout.tsx:13-32`; `login-1440-*` | Painel esquerdo em split de template (barra decorativa, três frases com `divide-y`, muito vazio); a 390 o domínio some | Usar o vocabulário do produto em tipografia pura (anatomia da beca ou exemplo de "becas montáveis e peça-gargalo"); no celular, uma linha curta do domínio sob "Entrar" | EVOLUCOES |
| F0-LOGIN-02 | P3 | 10, 5 | `login-form.tsx:37-44` | Senha sem "mostrar senha" | Botão de olho com `aria-label="Mostrar senha"` e `aria-pressed` no `TextField` de senha | EVOLUCOES |
| F0-LOGIN-03 | P3 | 8 | `login-1440-claro` | Asteriscos vermelhos num formulário em que tudo é obrigatório | Omitir o asterisco quando todos são obrigatórios ou marcar só os opcionais | EVOLUCOES |
| F0-LOGIN-04 | P3 | 8 | detector `straggler`, 390 | "redefinir." sozinha na última linha do texto de ajuda | `text-wrap: pretty` no parágrafo | Corrigido em 544ff4b |
