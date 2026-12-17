import { describe, expect, it } from 'vitest'
import { validarEnv } from './env'

const base = {
  DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/x',
  JWT_EQUIPE_SECRET: 'x'.repeat(32),
}

const s3 = {
  S3_ENDPOINT: 'https://minio.exemplo.local',
  S3_ACCESS_KEY: 'chave',
  S3_SECRET_KEY: 'segredo',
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
    const env = validarEnv({ ...base, ...s3, NODE_ENV: 'production', TRUST_PROXY: '1' })
    expect(env.API_HOST).toBe('0.0.0.0')
    expect(env.COOKIE_SECURE).toBe(true)
  })

  it('respeita API_HOST e COOKIE_SECURE explícitos', () => {
    const env = validarEnv({
      ...base,
      ...s3,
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
    expect(
      validarEnv({ ...base, ...s3, NODE_ENV: 'production', TRUST_PROXY: '1' }).TRUST_PROXY,
    ).toBe(1)
  })

  it('em desenvolvimento usa o MinIO local e as credenciais do compose como padrão', () => {
    const env = validarEnv({ ...base, MINIO_ROOT_USER: 'usuario', MINIO_ROOT_PASSWORD: 'senha' })
    expect(env.S3_ENDPOINT).toBe('http://127.0.0.1:4714')
    expect(env.S3_ACCESS_KEY).toBe('usuario')
    expect(env.S3_SECRET_KEY).toBe('senha')
    expect(env.S3_REGION).toBe('us-east-1')
    expect(env.S3_BUCKET_EFETIVO).toBe('becas')
  })

  it('no teste usa o bucket de teste', () => {
    expect(validarEnv({ ...base, NODE_ENV: 'test' }).S3_BUCKET_EFETIVO).toBe('becas-test')
    expect(
      validarEnv({ ...base, NODE_ENV: 'test', S3_BUCKET_TEST: 'outro' }).S3_BUCKET_EFETIVO,
    ).toBe('outro')
  })

  it('S3_ACCESS_KEY explícita vence a do MinIO', () => {
    const env = validarEnv({ ...base, S3_ACCESS_KEY: 'a', MINIO_ROOT_USER: 'b' })
    expect(env.S3_ACCESS_KEY).toBe('a')
  })

  it('em produção exige endpoint e credenciais do armazenamento', () => {
    const producao = { ...base, NODE_ENV: 'production', TRUST_PROXY: '1' }
    expect(() => validarEnv(producao)).toThrow(/S3_ENDPOINT/)
    expect(() => validarEnv({ ...producao, S3_ENDPOINT: 'https://x', S3_ACCESS_KEY: 'a' })).toThrow(
      /S3_SECRET_KEY/,
    )
  })

  it('deriva o segredo das URLs de arquivo do segredo do JWT, e respeita o explícito', () => {
    const derivado = validarEnv(base).ARQUIVOS_URL_SECRET
    expect(derivado).toMatch(/^[0-9a-f]{64}$/)
    expect(derivado).not.toBe(base.JWT_EQUIPE_SECRET)
    expect(validarEnv({ ...base, ARQUIVOS_URL_SECRET: 'y'.repeat(40) }).ARQUIVOS_URL_SECRET).toBe(
      'y'.repeat(40),
    )
    expect(() => validarEnv({ ...base, ARQUIVOS_URL_SECRET: 'curto' })).toThrow(
      /ARQUIVOS_URL_SECRET/,
    )
  })
})
