# gestao-becas

Leia `CONTEXT.md` (o quê e por quê) e `INSTRUCTIONS.md` (como executar) antes de qualquer tarefa.

## Divisão de modelos (padrão do projeto)

| Papel | Modelo | Agente |
|---|---|---|
| Advisor: orquestra, revisa planos e diffs, fecha a fase | Opus | sessão principal e `revisor` |
| Planejamento | Fable | `planejador` |
| Escrita de código | Sonnet | `escritor` |
| Leitura de diretórios, comandos simples, cálculos básicos | Haiku | `leitor` |

- A sessão principal roda em Opus e não escreve código de feature: delega ao `escritor`.
- Todo plano de fase sai do `planejador` e passa pela revisão do Opus antes de virar código.
- Listar pastas, contar arquivos, conferir existência e contas simples vão para o `leitor`.
- Detalhes do fluxo em `INSTRUCTIONS §1.10`.

## Interface

Padrão visual e de projeto copiado do Fotuni, em monocromático e sem marca (`INSTRUCTIONS §1.8`). Crítica de UI com as skills do `INSTRUCTIONS §1.9` em toda fase com tela.
