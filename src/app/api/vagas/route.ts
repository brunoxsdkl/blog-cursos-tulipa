import { NextResponse } from "next/server"
import { supabase } from "@/lib/supabase"

const cursosDoBlog: { slug: string; nomes: string[] }[] = [
  {
    slug: "saboaria-artesanal-modulo-1",
    nomes: ["Saboaria Artesanal", "Saboaria Artesanal – Módulo 1", "Saboaria Básica", "Saboaria Fitoterápica", "Saboaria Artesanal – Módulo 2"],
  },
  {
    slug: "velas-artesanais-completo",
    nomes: ["Velas Artesanais", "Velas Artesanais – Apostila Completa", "Velas Artesanais – Apostila", "Velas Artesanais – Módulo 1", "Velas Artesanais - Modulo 1", "Velas Artesanais 2", "Velas Artesanais – Módulo 2"],
  },
  {
    slug: "cosmeticos-perfumaria-completo",
    nomes: ["Cosméticos & Perfumaria Artesanal", "Cosmeticos & Perfumaria Artesanal", "Cosméticos & Perfumaria", "Cosmeticos & Perfumaria", "Cosméticos & Perfumaria – Módulo 1", "Cosmeticos & Perfumaria - Modulo 1", "Cosmético e Perfumaria", "Cosmético 2", "Cosméticos & Perfumaria 2"],
  },
  {
    slug: "produtos-limpeza",
    nomes: ["Produtos de Limpeza Artesanais", "Produtos de Limpeza"],
  },
]

const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")

export async function GET() {
  const { data: cursos, error } = await supabase
    .from("cursos")
    .select("id, nome, vagas, valor, data, horario, horario_inicio, horario_termino, alunos(id, status_pagamento)")

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  type Turma = {
    data: string | null
    horario_inicio: string | null
    horario_termino: string | null
    vagas_totais: number
    vagas_preenchidas: number
    valor: number
  }

  const hoje = new Date().toISOString().slice(0, 10)
  const agrupado: Record<string, Turma[]> = {}

  for (const curso of cursos || []) {
    const nomeNormalizado = normalizar(curso.nome)
    const entrada = cursosDoBlog.find((c) =>
      c.nomes.some((nome) => normalizar(nome) === nomeNormalizado)
    )
    if (!entrada) continue
    // descarta turmas que já aconteceram; mantém datas nulas (a definir)
    if (curso.data && curso.data < hoje) continue
    if (!agrupado[entrada.slug]) agrupado[entrada.slug] = []
    agrupado[entrada.slug].push({
      data: curso.data ?? null,
      horario_inicio: curso.horario_inicio ?? null,
      horario_termino: curso.horario_termino ?? null,
      vagas_totais: curso.vagas ?? 20,
      vagas_preenchidas: curso.alunos?.filter((a) => a.status_pagamento === "Pago").length ?? 0,
      valor: curso.valor ?? 0,
    })
  }

  const ordenarPorData = (turmas: Turma[]) =>
    [...turmas].sort((a, b) => {
      if (!a.data) return 1
      if (!b.data) return -1
      return a.data.localeCompare(b.data)
    })

  const vagas: Record<string, unknown> = {}
  for (const [slug, turmasRaw] of Object.entries(agrupado)) {
    const turmas = ordenarPorData(turmasRaw)
    const proxima = turmas[0]
    if (!proxima) continue
    vagas[slug] = {
      valor: proxima.valor,
      turmas,
      data: proxima.data,
      horario_inicio: proxima.horario_inicio,
      horario_termino: proxima.horario_termino,
      vagas_totais: proxima.vagas_totais,
      vagas_preenchidas: proxima.vagas_preenchidas,
    }
  }

  return NextResponse.json(vagas)
}
