import { describe, expect, it } from 'vitest'
import { validarEnv } from './env'

const base = {
  DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/x',
  JWT_EQUIPE_SECRET: 'x'.repeat(32),
}

describe('validarEnv', () => {
  it('rejeita segredo curto', () => {
    expect(() => validarEnv({ ...base, JWT_EQUIPE_SECRET: 'curto' })).toThrow(/JWT_EQUIPE_SECRET/)
  })

  it('exige DATABASE_URL', () => {
    expect(() => validarEnv({ JWT_EQUIPE_SECRET: base.JWT_EQUIPE_SECRET })).toThrow(/DATABASE_URL/)
  })

  it('aplica os padrões de desenvolvimento', () => {
    const env = validarEnv(base)
    expect(env.API_PORT).toBe(4710)
    expect(env.API_HOST).toBe('127.0.0.1')
    expect(env.COOKIE_SECURE).toBe(false)
    expect(env.REFRESH_TTL_DIAS).toBe(14)
    expect(env.JWT_EQUIPE_ACCESS_TTL).toBe('15m')
    expect(env.TRUST_PROXY).toBe(0)
  })

  it('em produção escuta em todas as interfaces e usa cookie seguro', () => {
    const env = validarEnv({ ...base, NODE_ENV: 'production', TRUST_PROXY: '1' })
    expect(env.API_HOST).toBe('0.0.0.0')
    expect(env.COOKIE_SECURE).toBe(true)
  })

  it('respeita API_HOST e COOKIE_SECURE explícitos', () => {
    const env = validarEnv({
      ...base,
      NODE_ENV: 'production',
      TRUST_PROXY: '1',
      API_HOST: '127.0.0.1',
      COOKIE_SECURE: 'false',
    })
    expect(env.API_HOST).toBe('127.0.0.1')
    expect(env.COOKIE_SECURE).toBe(false)
  })

  it('em produção exige TRUST_PROXY de 1 ou mais', () => {
    expect(() => validarEnv({ ...base, NODE_ENV: 'production' })).toThrow(/TRUST_PROXY/)
    expect(() => validarEnv({ ...base, NODE_ENV: 'production', TRUST_PROXY: '0' })).toThrow(
      /TRUST_PROXY/,
    )
    expect(validarEnv({ ...base, NODE_ENV: 'production', TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1)
  })
})
