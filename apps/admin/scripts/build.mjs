// Build de produção do admin.
// O .env da raiz tem NODE_ENV=development (serve à API) e o Vite o obedece quando NODE_ENV não vem do
// ambiente: o build saía em modo dev (jsxDEV, caminhos absolutos e bundle maior). Fixar aqui, antes de
// o Vite resolver a configuração, e funciona igual no Windows e no Linux (sem `cross-env`).
process.env.NODE_ENV = 'production'

const { build } = await import('vite')
await build({ mode: 'production' })
