export function QueryError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="space-y-3 p-8 text-center">
      <p>Não foi possível carregar os dados.</p>
      <button className="font-semibold text-link" onClick={retry}>Tentar novamente</button>
    </div>
  )
}
