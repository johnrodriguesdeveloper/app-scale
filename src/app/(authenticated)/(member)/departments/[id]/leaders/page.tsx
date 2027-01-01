"use client"

import { use } from "react"
import { Loader2, Search, ShieldCheck, Trash2, UserPlus } from "lucide-react"
import { useDepartmentLeaders } from "@/features/departments/useDepartmentLeaders"
import { ConfirmModal } from "@/components/on-demand-modals"
import { MemberAvatar } from "@/components/MemberAvatar"
import { Input } from "@/components/ui/input"

export default function DepartmentLeadersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)

  const {
    leaders,
    search,
    loading,
    confirmModalVisible,
    setConfirmModalVisible,
    confirmConfig,
    handleAddLeader,
    requestRemoveLeader,
    executeRemoveLeader,
  } = useDepartmentLeaders(id)

  return (
    <div>
      <h2 className="mb-3 text-lg font-bold">Líderes</h2>
      <div>
        <div className="flex items-center gap-3 rounded-xl border border-input bg-card px-4 dark:bg-muted">
          <Search className="size-5 text-muted-foreground" />
          <Input
            placeholder="Buscar membro para virar líder"
            value={search.text}
            onChange={(e) => search.setText(e.target.value)}
            className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
        </div>

        {search.searching && (
          <div className="mt-3 flex flex-col items-center gap-1">
            <Loader2 className="size-5 animate-spin text-link" />
            <p className="text-sm text-muted-foreground">Buscando...</p>
          </div>
        )}

        {search.failed && <button className="mt-3 text-link" onClick={() => search.retry()}>Tentar novamente</button>}
        {search.results.length > 0 && (
          <div className="mt-3">
            <p className="mb-2 text-sm font-medium text-muted-foreground">
              Resultados da busca ({search.results.length})
            </p>
            <div className="flex flex-col gap-2">
              {search.results.map((user) => (
                <button
                  key={user.id}
                  onClick={() => handleAddLeader(user.id)}
                  className="flex items-center gap-3 rounded-2xl bg-card p-3 text-left"
                >
                  <MemberAvatar
                    avatarUrl={user.avatar_url}
                    name={user.full_name}
                    className="size-10 shrink-0"
                  />
                  <div className="flex-1">
                    <p className="font-medium">{user.full_name || "Sem nome"}</p>
                    {user.email && <p className="text-sm text-muted-foreground">{user.email}</p>}
                  </div>
                  <UserPlus className="size-5 text-link" />
                </button>
              ))}
              {search.hasMore && (
                <button disabled={search.loadingMore} className="p-2 text-link" onClick={() => search.loadMore()}>
                  {search.loadingMore ? "Carregando..." : "Ver mais"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm text-muted-foreground">{leaders.length === 1 ? "1 líder" : `${leaders.length} líderes`}</p>

        {loading ? (
          <div className="flex flex-col items-center gap-2 py-8">
            <Loader2 className="size-8 animate-spin text-link" />
            <p className="text-muted-foreground">Carregando líderes...</p>
          </div>
        ) : leaders.length > 0 ? (
          <div className="flex flex-col gap-3">
            {leaders.map((leader) => (
              <div
                key={leader.id}
                className="rounded-3xl bg-card p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex flex-1 items-center gap-3">
                    <MemberAvatar
                      avatarUrl={leader.profiles.avatar_url}
                      name={leader.profiles.full_name}
                      className="size-10 shrink-0"
                    />
                    <div className="flex-1">
                      <p className="font-semibold">{leader.profiles.full_name}</p>
                      {leader.profiles.email && (
                        <p className="text-sm text-muted-foreground">{leader.profiles.email}</p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => requestRemoveLeader(leader.id, leader.profiles.full_name)}
                    aria-label={`Remover ${leader.profiles.full_name} da liderança`}
                    className="flex size-11 items-center justify-center rounded-full bg-destructive/15"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-3xl bg-card p-6 text-center">
            <ShieldCheck className="size-8 text-muted-foreground" />
            <p className="mt-2 text-muted-foreground">Nenhum líder definido ainda</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Use a busca acima para adicionar líderes
            </p>
          </div>
        )}
      </div>

      <ConfirmModal
        visible={confirmModalVisible}
        title={confirmConfig.title}
        message={confirmConfig.message}
        isDestructive
        loading={confirmConfig.loading}
        onConfirm={executeRemoveLeader}
        onCancel={() => setConfirmModalVisible(false)}
      />
    </div>
  )
}
