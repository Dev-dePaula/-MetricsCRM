const ERRORS: Record<string, string> = {
  credenciais: "E-mail ou senha incorretos.",
  bloqueado: "Muitas tentativas. Aguarde 15 minutos.",
  dados: "Preencha e-mail e senha.",
};

export default function Login({ searchParams }: { searchParams: { error?: string } }) {
  const msg = searchParams.error ? ERRORS[searchParams.error] ?? "Erro ao entrar." : null;
  return (
    <main className="login">
      <h1>MarkSuite Ads</h1>
      <p className="muted">Acesso restrito a equipe.</p>
      <form action="/api/login" method="post" className="card">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
        <label htmlFor="password">Senha</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        <p><button type="submit">Entrar</button></p>
        {msg && <div className="err" role="alert">{msg}</div>}
      </form>
    </main>
  );
}
