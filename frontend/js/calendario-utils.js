/**
 * Utilitários compartilhados entre o calendário e a impressão.
 * Expostos em window.CalendarioUtils (JS puro, sem módulos ES).
 */
(function () {
  "use strict";

  /**
   * Retorna uma matriz de semanas × 7 dias para o mês informado.
   * Cada célula: { dia: number, doMes: boolean, data: Date }
   * - `doMes: false` para dias do mês anterior/seguinte (esmaecidos).
   */
  function obterMatrizDoMes(ano, mes) {
    const primeiro = new Date(ano, mes - 1, 1);
    const diaSemanaInicio = primeiro.getDay(); // 0 = domingo
    const ultimoDia = new Date(ano, mes, 0).getDate();

    const semanas = [];
    let semana = [];

    // Dias do mês anterior
    const mesAnterior = new Date(ano, mes - 1, 0);
    const ultimoDiaAnterior = mesAnterior.getDate();
    for (let i = diaSemanaInicio - 1; i >= 0; i--) {
      const dia = ultimoDiaAnterior - i;
      semana.push({ dia, doMes: false, data: new Date(ano, mes - 2, dia) });
    }

    // Dias do mês
    for (let dia = 1; dia <= ultimoDia; dia++) {
      semana.push({ dia, doMes: true, data: new Date(ano, mes - 1, dia) });
      if (semana.length === 7) {
        semanas.push(semana);
        semana = [];
      }
    }

    // Dias do próximo mês
    let diaProximo = 1;
    while (semana.length > 0 && semana.length < 7) {
      semana.push({ dia: diaProximo, doMes: false, data: new Date(ano, mes, diaProximo) });
      diaProximo++;
    }
    if (semana.length > 0) semanas.push(semana);

    return semanas;
  }

  /**
   * Extrai "YYYY-MM-DD" de uma Date no fuso informado.
   * Usa Intl.DateTimeFormat (sem dependência).
   */
  function obterChaveDia(data, fuso) {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return fmt.format(data); // já vem "YYYY-MM-DD"
  }

  /**
   * Agrupa plantões por dia no fuso. Retorna Map<"YYYY-MM-DD", Array<plantao>>.
   * Cada plantão do grupo é ordenado por hora_inicio.
   */
  function agruparPlantoesPorDia(plantoes, fuso) {
    const mapa = new Map();
    for (const p of plantoes || []) {
      const chave = p.data; // o backend já entrega "data" como YYYY-MM-DD no fuso
      if (!mapa.has(chave)) mapa.set(chave, []);
      mapa.get(chave).push(p);
    }
    for (const arr of mapa.values()) {
      arr.sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
    }
    return mapa;
  }

  /**
   * "2026-12" → "Dezembro 2026"
   */
  function formatarMes(mes) {
    const [ano, m] = mes.split("-").map(Number);
    const d = new Date(ano, m - 1, 1);
    const nome = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return nome.charAt(0).toUpperCase() + nome.slice(1);
  }

  /**
   * "07:00" + "19:00" → "07:00–19:00"
   * Se data_fim > data, adiciona " (+1)".
   */
  function formatarHorario(plantao) {
    const base = `${plantao.hora_inicio}–${plantao.hora_fim}`;
    if (plantao.data_fim && plantao.data_fim !== plantao.data) {
      return `${base} (+1)`;
    }
    return base;
  }

  /**
   * Ordena plantões por hora_inicio (localeCompare em HH:mm).
   */
  function ordenarPlantoesDoDia(plantoes) {
    return [...plantoes].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
  }

  window.CalendarioUtils = {
    obterMatrizDoMes,
    obterChaveDia,
    agruparPlantoesPorDia,
    formatarMes,
    formatarHorario,
    ordenarPlantoesDoDia,
  };
})();