const ERRORS: Record<string, string> = {
  chave: "Chave mestra incorreta.",
  email: "E-mail invalido.",
  senha: "A senha precisa ter 12 ou mais caracteres.",
  bloqueado: "Muitas tentativas. Aguarde 15 minutos.",
};

export default function Setup({ searchParams }: { searchParams: { error?: string } }) {
  const msg = searchParams.error ? ERRORS[searchParams.error] ?? "Erro." : null;
  return (
    <main className="login">
      <h1>Criar usuario</h1>
      <p className="muted">Use a chave mestra (CRON_SECRET) cadastrada na Vercel.</p>
      <form action="/api/setup" method="post" className="card">
        <label htmlFor="secret">Chave mestra</label>
        <input id="secret" name="secret" type="password" autoComplete="off" required />
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required />
        <label htmlFor="password">Senha (12+ caracteres)</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
        <label htmlFor="role">Perfil</label>
        <select id="role" name="role" defaultValue="admin"><option value="admin">Administrador</option><option value="viewer">Leitor</option></select>
        <p><button type="submit">Criar</button></p>
        {msg && <div className="err" role="alert">{msg}</div>}
      </form>
    </main>
  );
}
