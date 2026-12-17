import { KeyRound, Pencil, Plus, UserCheck, UserX } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PAPEIS_EQUIPE, ROTULO_PAPEL, type Usuario } from '@becas/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  DataList,
  FilterSelect,
  PageHeader,
  RowActions,
  useListQuery,
  type Column,
} from '@becas/ui'
import { AlterarSenhaDialog, useAuth } from '@/features/auth'
import {
  RedefinirSenhaDialog,
  UsuarioFormDialog,
  useAtualizarUsuario,
  useUsuarios,
} from '@/features/usuarios'
import { formatarData, formatarDataHora } from '@/lib/formato'
import { mensagemDeErro } from '@/lib/http-error'
import { avisarComDesfazer } from '@/lib/toast-desfazer'

const FILTROS = ['papel', 'ativo'] as const
const TODOS = 'todos'

const OPCOES_PAPEL = [
  { value: TODOS, label: 'Todos os papéis' },
  ...PAPEIS_EQUIPE.map((papel) => ({ value: papel, label: ROTULO_PAPEL[papel] })),
]
const OPCOES_SITUACAO = [
  { value: TODOS, label: 'Todas as situações' },
  { value: 'true', label: 'Ativos' },
  { value: 'false', label: 'Inativos' },
]

export function UsuariosPage() {
  const { usuario: atual } = useAuth()
  const controls = useListQuery({ filtros: FILTROS, sort: 'nome' })
  const { data, isLoading, isError } = useUsuarios({ ...controls.query, ...controls.filters })
  const atualizar = useAtualizarUsuario()

  const [formAberto, setFormAberto] = useState(false)
  const [formAlvo, setFormAlvo] = useState<'criar' | Usuario>('criar')
  const [senhaAberta, setSenhaAberta] = useState(false)
  const [senhaAlvo, setSenhaAlvo] = useState<Usuario | null>(null)
  const [alterarSenhaAberta, setAlterarSenhaAberta] = useState(false)
  const [desativando, setDesativando] = useState<Usuario | null>(null)

  function abrirForm(alvo: 'criar' | Usuario) {
    setFormAlvo(alvo)
    setFormAberto(true)
  }

  async function alterarSituacao(usuario: Usuario, ativo: boolean): Promise<void> {
    try {
      await atualizar.mutateAsync({ id: usuario.id, dados: { ativo } })
    } catch (e) {
      toast.error(mensagemDeErro(e, 'Não foi possível alterar a situação.'))
      return
    }
    if (ativo) {
      toast.success('Usuário ativado.')
      return
    }
    avisarComDesfazer('Usuário desativado.', () => {
      void alterarSituacao(usuario, true)
    })
  }

  const colunas: Column<Usuario>[] = [
    {
      key: 'nome',
      header: 'Nome',
      sortable: true,
      render: (u) => (
        <span className="font-medium">
          {u.nome}
          {u.id === atual?.id && <span className="font-normal text-muted-foreground"> (você)</span>}
        </span>
      ),
    },
    { key: 'email', header: 'E-mail', sortable: true, render: (u) => u.email },
    {
      key: 'papel',
      header: 'Papel',
      sortable: true,
      render: (u) => <Badge variant="outline">{ROTULO_PAPEL[u.papel]}</Badge>,
    },
    {
      key: 'situacao',
      header: 'Situação',
      render: (u) =>
        u.ativo ? <Badge variant="success">Ativo</Badge> : <Badge variant="neutral">Inativo</Badge>,
    },
    {
      key: 'ultimoLoginEm',
      header: 'Último acesso',
      render: (u) => formatarDataHora(u.ultimoLoginEm),
    },
    {
      key: 'criadoEm',
      header: 'Cadastro',
      sortable: true,
      render: (u) => formatarData(u.criadoEm),
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (u) => (
        <RowActions
          actions={[
            { tipo: 'editar', label: 'Editar', icon: Pencil, onClick: () => abrirForm(u) },
            {
              tipo: 'extra',
              label: u.id === atual?.id ? 'Alterar senha' : 'Redefinir senha',
              icon: KeyRound,
              onClick: () => {
                if (u.id === atual?.id) {
                  setAlterarSenhaAberta(true)
                  return
                }
                setSenhaAlvo(u)
                setSenhaAberta(true)
              },
            },
            u.ativo
              ? {
                  tipo: 'alternar',
                  label: 'Desativar',
                  icon: UserX,
                  destructive: true,
                  hidden: u.id === atual?.id,
                  onClick: () => setDesativando(u),
                }
              : {
                  tipo: 'alternar',
                  label: 'Ativar',
                  icon: UserCheck,
                  onClick: () => void alterarSituacao(u, true),
                },
          ]}
        />
      ),
    },
  ]

  const filtroPapel = controls.filters.papel ?? TODOS
  const filtroSituacao = controls.filters.ativo ?? TODOS

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usuários"
        description="Quem acessa o sistema e com qual papel"
        actions={
          <Button onClick={() => abrirForm('criar')}>
            <Plus aria-hidden />
            Novo usuário
          </Button>
        }
      />

      <DataList<Usuario>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isError={isError}
        getRowId={(u) => u.id}
        searchPlaceholder="Buscar por nome ou e-mail"
        emptyMessage="Nenhum usuário cadastrado."
        errorMessage="Não foi possível carregar os usuários."
        emptyAction={
          <Button onClick={() => abrirForm('criar')}>
            <Plus aria-hidden />
            Novo usuário
          </Button>
        }
        filters={
          <>
            <FilterSelect
              placeholder="Papel"
              value={filtroPapel}
              onChange={(v) => controls.setFilter('papel', v === TODOS ? undefined : v)}
              options={OPCOES_PAPEL}
            />
            <FilterSelect
              placeholder="Situação"
              value={filtroSituacao}
              onChange={(v) => controls.setFilter('ativo', v === TODOS ? undefined : v)}
              options={OPCOES_SITUACAO}
            />
          </>
        }
      />

      <UsuarioFormDialog
        aberto={formAberto}
        alvo={formAlvo}
        usuarioAtualId={atual?.id}
        onOpenChange={setFormAberto}
      />
      <RedefinirSenhaDialog
        aberto={senhaAberta}
        usuario={senhaAlvo}
        onOpenChange={setSenhaAberta}
      />

      <AlterarSenhaDialog open={alterarSenhaAberta} onOpenChange={setAlterarSenhaAberta} />

      <AlertDialog
        open={desativando !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setDesativando(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar {desativando?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              A pessoa perde o acesso na hora e as sessões abertas são encerradas. Dá para ativar de
              novo depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (desativando) void alterarSituacao(desativando, false)
              }}
            >
              Desativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
