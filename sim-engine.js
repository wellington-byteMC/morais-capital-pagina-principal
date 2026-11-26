// MOTOR DE CONTAS da Morais Capital
// Cópia fiel de 'LP PADRÃO/simulador/index.html' (linhas 544 a 897), portado do engine.ts real.
// Não editar aqui sem atualizar a origem. Parâmetros: taxa adm 22%, fundo de reserva 1%, correção 5% a.a.,
// meia parcela até a contemplação, contemplação de exemplo na 30ª parcela (sorteio), prazo por faixa de crédito.
  function creditoNoPeriodo(credito, correcao, parcela){
    return credito * Math.pow(1 + correcao, Math.floor((parcela - 1) / 12));
  }

  function calcularFundoComeCotasSemestral(principal, taxaMensal, prazoMeses, aliquota){
    aliquota = aliquota || 0.15;
    let saldo = principal;
    let basePeriodo = principal;
    for(let mes = 1; mes <= prazoMeses; mes++){
      saldo = saldo * (1 + taxaMensal);
      if(mes % 6 === 0){
        const rendimento = saldo - basePeriodo;
        if(rendimento > 0){
          saldo -= rendimento * aliquota;
          basePeriodo = saldo;
        }
      }
    }
    return saldo;
  }

  function calcularParamsDerivados(inp, tabela){
    const { credito, taxaAdm, fundoReserva, prazoGrupo, correcaoCredito,
      parcelasRestantes, parcelasPagasAtéContemplar, meiaParcela,
      abateOuRatea, tipoLance, valorLanceLivre, usaEmbutido,
      abatimentoLance, vendeCarta, percentualRecompra } = inp;

    const parcelaEntrada = prazoGrupo - parcelasRestantes + 1;
    const parcelaContemplacao = parcelaEntrada + parcelasPagasAtéContemplar - 1;
    const parcelasPagasPreContemplacao = parcelaContemplacao - parcelaEntrada;
    const parcelaBase = (credito / prazoGrupo) * (1 + taxaAdm + fundoReserva);
    const creditoNaContemplacao = creditoNoPeriodo(credito, correcaoCredito, parcelaContemplacao);

    let percentualLance = 0;
    if(tipoLance === "LANCE LIVRE"){
      const embutido = usaEmbutido === "SIM" ? creditoNaContemplacao * 0.3 : 0;
      percentualLance = (valorLanceLivre + embutido) / creditoNaContemplacao;
    } else if(tipoLance === "FIDELIDADE"){
      percentualLance = 0.3;
    }

    let lanceTotal = 0;
    if(tipoLance === "LANCE LIVRE"){
      lanceTotal = usaEmbutido === "SIM"
        ? creditoNaContemplacao * 0.3 + creditoNaContemplacao * Math.max(percentualLance - 0.3, 0)
        : creditoNaContemplacao * percentualLance;
    } else if(tipoLance === "FIDELIDADE"){
      lanceTotal = creditoNaContemplacao * 0.3;
    }

    const parcelaFull = tabela.length > 0 && parcelaContemplacao <= tabela.length
      ? tabela[parcelaContemplacao - 1].parcelaCheiaCorrigida : 0;
    const lanceEmParcelas = lanceTotal === 0 ? 0 : Math.floor(lanceTotal / (parcelaFull || 1));

    const prazoAposContemplacao = prazoGrupo - parcelaContemplacao;
    const prazoMantido = abatimentoLance === "REDUZIR PRAZO"
      ? Math.max(0, prazoAposContemplacao - lanceEmParcelas) : prazoAposContemplacao;
    const prazoEfetivo = prazoAposContemplacao + (meiaParcela === "MEIA" ? (parcelaContemplacao - parcelaEntrada + 1) / 2 : 0);

    const parcelaFuroNaContemplacao = tabela.length > 0 && parcelaContemplacao <= tabela.length
      ? tabela[parcelaContemplacao - 1].parcelaBaseFuro : 0;
    const descontoVencidas = abateOuRatea === "DESCONTAR" ? (parcelaEntrada - 1) * parcelaFuroNaContemplacao : 0;

    let fatorCredito = 1;
    if(tipoLance === "FIDELIDADE") fatorCredito = 1 - percentualLance;
    else if(tipoLance === "LANCE LIVRE" && usaEmbutido === "SIM") fatorCredito = 0.7;

    let creditoDaCarta;
    if(vendeCarta === "SIM"){
      creditoDaCarta = creditoNaContemplacao * fatorCredito * percentualRecompra;
    } else {
      creditoDaCarta = creditoNaContemplacao * fatorCredito - (abateOuRatea === "DESCONTAR" ? descontoVencidas : 0);
    }

    let boletoLanceLivre = 0;
    if(tipoLance === "LANCE LIVRE"){
      boletoLanceLivre = usaEmbutido === "SIM"
        ? creditoNaContemplacao * Math.max(percentualLance - 0.3, 0)
        : creditoNaContemplacao * percentualLance;
    }

    let desembolso = 0;
    for(let i = parcelaEntrada; i <= parcelaContemplacao && i <= tabela.length; i++){
      desembolso += tabela[i - 1].oquePaga;
    }
    if(abateOuRatea === "DESCONTAR") desembolso += descontoVencidas;

    let parcelaPosContemplacao = 0;
    if(vendeCarta === "SIM"){
      parcelaPosContemplacao = creditoDaCarta - desembolso;
    } else if(parcelaContemplacao + 1 <= tabela.length){
      parcelaPosContemplacao = tabela[parcelaContemplacao].oquePaga;
    }

    const prazoRestante = abatimentoLance === "REDUZIR PRAZO" ? prazoMantido : prazoGrupo - parcelaContemplacao;

    return { parcelaEntrada, parcelaContemplacao, parcelasPagasPreContemplacao, parcelaBase,
      percentualLance, lanceTotal, lanceEmParcelas, prazoAposContemplacao, prazoMantido, prazoEfetivo,
      creditoNaContemplacao, creditoDaCarta, boletoLanceLivre, desembolso, parcelaPosContemplacao, prazoRestante };
  }

  function gerarTabela(inp, p){
    const { credito, taxaAdm, fundoReserva, prazoGrupo, correcaoCredito,
      meiaParcela, abateOuRatea, tipoLance, usaEmbutido,
      abatimentoLance, retornoAluguelMes, correcaoImovelAno } = inp;
    const { parcelaEntrada, parcelaContemplacao, lanceEmParcelas,
      prazoAposContemplacao, prazoMantido, prazoEfetivo,
      percentualLance, creditoDaCarta, boletoLanceLivre } = p;

    const tabela = [];
    let fatorCredito = 1;
    if(tipoLance === "FIDELIDADE") fatorCredito = 1 - percentualLance;
    else if(tipoLance === "LANCE LIVRE" && usaEmbutido === "SIM") fatorCredito = 0.7;

    const MAX_PARCELAS = prazoGrupo + 1;
    let desembolsoAcumulado = 0;

    for(let n = 1; n <= MAX_PARCELAS; n++){
      const creditoAtualizado = creditoNoPeriodo(credito, correcaoCredito, n);

      let parcelaCheiaCorrigida = 0;
      if(n <= prazoGrupo){
        const denom = n >= parcelaEntrada ? prazoGrupo - parcelaEntrada + 1 : prazoGrupo - n + 1;
        parcelaCheiaCorrigida = (creditoAtualizado / denom) * (1 + taxaAdm + fundoReserva);
      }

      const parcelaBaseFixa = n <= prazoGrupo
        ? (creditoAtualizado / (prazoGrupo - parcelaEntrada + 1)) * (1 + taxaAdm + fundoReserva) : 0;
      const parcelaBaseFuro = n <= prazoGrupo
        ? (creditoAtualizado / prazoGrupo) * (1 + taxaAdm + fundoReserva) : 0;

      const baseCalculo = abateOuRatea === "DESCONTAR" ? parcelaBaseFuro : parcelaCheiaCorrigida;

      let oquePaga = 0;
      if(n < parcelaEntrada){
        oquePaga = 0;
      } else if(n <= parcelaContemplacao){
        const base2 = abateOuRatea === "DESCONTAR" ? parcelaBaseFuro : parcelaBaseFixa;
        oquePaga = meiaParcela === "MEIA" ? base2 * 0.5 : base2;
      } else {
        if(abatimentoLance === "REDUZIR PRAZO"){
          oquePaga = n <= parcelaContemplacao + prazoMantido
            ? baseCalculo * (prazoEfetivo / prazoAposContemplacao) : 0;
        } else {
          oquePaga = n <= prazoGrupo
            ? baseCalculo * (prazoEfetivo - lanceEmParcelas) / prazoAposContemplacao : 0;
        }
      }

      let boletoLance = 0;
      if(n === parcelaContemplacao && tipoLance === "LANCE LIVRE") boletoLance = boletoLanceLivre;

      if(n >= parcelaEntrada && (oquePaga > 0 || boletoLance > 0)){
        desembolsoAcumulado += oquePaga + boletoLance;
      }

      let aluguelEstimado = 0;
      if(n > parcelaContemplacao && n <= prazoGrupo){
        aluguelEstimado = creditoDaCarta * retornoAluguelMes
          * Math.pow(1 + correcaoImovelAno, Math.floor((n - parcelaContemplacao - 1) / 12));
      }

      tabela.push({ parcela:n, creditoAtualizado, parcelaCheiaCorrigida, oquePaga, boletoLance,
        desembolsoAcumulado, parcelaBaseFixa, aluguelEstimado, parcelaBaseFuro });
    }
    return tabela;
  }

  function calcularParamsBootstrap(inp){
    const { credito, taxaAdm, fundoReserva, prazoGrupo, correcaoCredito,
      parcelasRestantes, parcelasPagasAtéContemplar, meiaParcela,
      tipoLance, valorLanceLivre, usaEmbutido, abatimentoLance,
      vendeCarta, percentualRecompra } = inp;

    const parcelaEntrada = prazoGrupo - parcelasRestantes + 1;
    const parcelaContemplacao = parcelaEntrada + parcelasPagasAtéContemplar - 1;
    const creditoNaContemplacao = creditoNoPeriodo(credito, correcaoCredito, parcelaContemplacao);

    let percentualLance = 0;
    if(tipoLance === "LANCE LIVRE"){
      const embutido = usaEmbutido === "SIM" ? creditoNaContemplacao * 0.3 : 0;
      percentualLance = (valorLanceLivre + embutido) / creditoNaContemplacao;
    } else if(tipoLance === "FIDELIDADE") percentualLance = 0.3;

    let lanceTotal = 0;
    if(tipoLance === "LANCE LIVRE"){
      lanceTotal = usaEmbutido === "SIM"
        ? creditoNaContemplacao * 0.3 + creditoNaContemplacao * Math.max(percentualLance - 0.3, 0)
        : creditoNaContemplacao * percentualLance;
    } else if(tipoLance === "FIDELIDADE") lanceTotal = creditoNaContemplacao * 0.3;

    const denomEstimado = prazoGrupo - parcelaEntrada + 1;
    const parcelaFullEstimada = (creditoNaContemplacao / denomEstimado) * (1 + taxaAdm + fundoReserva);
    const lanceEmParcelas = lanceTotal === 0 ? 0 : Math.floor(lanceTotal / parcelaFullEstimada);
    const prazoAposContemplacao = prazoGrupo - parcelaContemplacao;
    const prazoMantido = abatimentoLance === "REDUZIR PRAZO"
      ? Math.max(0, prazoAposContemplacao - lanceEmParcelas) : prazoAposContemplacao;
    const prazoEfetivo = prazoAposContemplacao + (meiaParcela === "MEIA" ? (parcelaContemplacao - parcelaEntrada + 1) / 2 : 0);

    let fatorCredito = 1;
    if(tipoLance === "FIDELIDADE") fatorCredito = 1 - percentualLance;
    else if(tipoLance === "LANCE LIVRE" && usaEmbutido === "SIM") fatorCredito = 0.7;

    let boletoLanceLivre = 0;
    if(tipoLance === "LANCE LIVRE"){
      boletoLanceLivre = usaEmbutido === "SIM"
        ? creditoNaContemplacao * Math.max(percentualLance - 0.3, 0)
        : creditoNaContemplacao * percentualLance;
    }

    const creditoDaCarta = vendeCarta === "SIM"
      ? creditoNaContemplacao * fatorCredito * percentualRecompra
      : creditoNaContemplacao * fatorCredito;

    const parcelaInicialEstimada = (creditoNoPeriodo(credito, correcaoCredito, parcelaEntrada) / denomEstimado)
      * (1 + taxaAdm + fundoReserva) * (meiaParcela === "MEIA" ? 0.5 : 1);
    const desembolso = parcelaInicialEstimada * (parcelasPagasAtéContemplar + 1) + boletoLanceLivre;
    const parcelaPosEstimada = (creditoNaContemplacao / prazoAposContemplacao) * (1 + taxaAdm + fundoReserva)
      * (prazoEfetivo - lanceEmParcelas) / prazoAposContemplacao;

    return { parcelaEntrada, parcelaContemplacao, parcelaBase: 0, percentualLance, lanceTotal, lanceEmParcelas,
      prazoAposContemplacao, prazoMantido, prazoEfetivo, creditoNaContemplacao, creditoDaCarta,
      boletoLanceLivre, desembolso, parcelaPosContemplacao: parcelaPosEstimada,
      prazoRestante: abatimentoLance === "REDUZIR PRAZO" ? prazoMantido : prazoAposContemplacao };
  }

  function irrSimples(fluxos, guess, maxIter, tol){
    guess = guess || 0.01; maxIter = maxIter || 1000; tol = tol || 1e-7;
    let inicio = 0;
    while(inicio < fluxos.length && fluxos[inicio] === 0) inicio++;
    const f = fluxos.slice(inicio);
    if(f.length === 0) return 0;
    let rate = guess;
    for(let iter = 0; iter < maxIter; iter++){
      let npv = 0, dnpv = 0;
      for(let t = 0; t < f.length; t++){
        if(f[t] === 0) continue;
        const disc = Math.pow(1 + rate, t);
        npv += f[t] / disc;
        dnpv -= (t * f[t]) / (disc * (1 + rate));
      }
      if(Math.abs(dnpv) < 1e-12) break;
      const newRate = rate - npv / dnpv;
      if(!isFinite(newRate) || Math.abs(newRate) > 100) return NaN;
      if(Math.abs(newRate - rate) < tol) return newRate;
      rate = newRate;
    }
    return rate;
  }

  function calcular(inp){
    const paramsBootstrap = calcularParamsBootstrap(inp);
    const tabelaBootstrap = gerarTabela(inp, paramsBootstrap);
    const params = calcularParamsDerivados(inp, tabelaBootstrap);
    const tabela = gerarTabela(inp, params);
    const paramsFinal = calcularParamsDerivados(inp, tabela);
    const tabelaFinal = gerarTabela(inp, paramsFinal);

    const aluguelEstimado = paramsFinal.creditoDaCarta * inp.retornoAluguelMes;
    const aluguelAirbnb = paramsFinal.creditoDaCarta * (inp.retornoAluguelMes * 2);
    const parcelaPos = paramsFinal.parcelaPosContemplacao;
    const diferencaAPagar = Math.abs(aluguelEstimado - parcelaPos);

    const desembolsoVenda = paramsFinal.desembolso + paramsFinal.boletoLanceLivre;
    const valorVenda = paramsFinal.creditoDaCarta * inp.percentualRecompra;
    const lucroLiquidoVenda = valorVenda - desembolsoVenda;
    const retornoTotalPercent = desembolsoVenda > 0 ? lucroLiquidoVenda / desembolsoVenda : 0;

    let custoTotalAplicacao = 0;
    for(let i = paramsFinal.parcelaEntrada; i <= inp.prazoGrupo && i <= tabelaFinal.length; i++){
      custoTotalAplicacao += tabelaFinal[i - 1].oquePaga;
    }
    custoTotalAplicacao += paramsFinal.boletoLanceLivre;

    const valorCorrigidoAplicacao = calcularFundoComeCotasSemestral(
      paramsFinal.creditoDaCarta, inp.txInvestimentoComparativo, paramsFinal.prazoAposContemplacao);
    const lucroLiquidoAplicacao = valorCorrigidoAplicacao - custoTotalAplicacao;

    const parcelaInicial = inp.meiaParcela === "MEIA"
      ? (tabelaFinal[paramsFinal.parcelaEntrada - 1]?.parcelaBaseFixa || 0) * 0.5
      : (tabelaFinal[paramsFinal.parcelaEntrada - 1]?.parcelaBaseFixa || 0);

    // Rentabilidade ao mês (aproximação por juros compostos equivalentes, já que não
    // portamos o IRR completo do fluxo de caixa aqui — suficiente pra uma prévia)
    const retornoAoMesVenda = desembolsoVenda > 0 && paramsFinal.parcelaContemplacao > 0
      ? Math.pow(valorVenda / desembolsoVenda, 1 / paramsFinal.parcelaContemplacao) - 1 : 0;
    const retornoAoMesAplicacao = custoTotalAplicacao > 0 && paramsFinal.prazoAposContemplacao > 0
      ? Math.pow(valorCorrigidoAplicacao / custoTotalAplicacao, 1 / paramsFinal.prazoAposContemplacao) - 1 : 0;
    const retornoTotalPercentAplicacao = custoTotalAplicacao > 0
      ? (valorCorrigidoAplicacao / custoTotalAplicacao - 1) : 0;

    // % que o inquilino paga do imóvel: total de aluguel recebido ao longo do Consórcio
    // dividido pelo custo final total pago no Consórcio
    let aluguelTotalRecebido = 0;
    for(let i = paramsFinal.parcelaContemplacao + 1; i <= inp.prazoGrupo && i <= tabelaFinal.length; i++){
      aluguelTotalRecebido += tabelaFinal[i - 1].aluguelEstimado;
    }
    const percentualInquilino = custoTotalAplicacao > 0 ? (aluguelTotalRecebido / custoTotalAplicacao) * 100 : 0;

    return {
      parcelaContemplacao: paramsFinal.parcelaContemplacao,
      parcelaInicial,
      creditoDaCarta: paramsFinal.creditoDaCarta,
      parcelaPosContemplacao: parcelaPos,
      aluguelEstimado, aluguelAirbnb, diferencaAPagar, percentualInquilino,
      valorVenda, lucroLiquidoVenda, retornoTotalPercent, retornoAoMesVenda,
      custoTotalAplicacao, valorCorrigidoAplicacao, lucroLiquidoAplicacao,
      retornoAoMesAplicacao, retornoTotalPercentAplicacao
    };
  }

  // ═══════════════════════════════════════════════════════════
  // PARÂMETROS FIXOS CONFIRMADOS
  // ═══════════════════════════════════════════════════════════
  // Financiamento SAC — parâmetros validados batendo exatamente com os totais reais
  // já confirmados (300k/600k/1mi) da calculadora da Morais Capital.
  function calcularFinanciamento(valorImovel){
    const prazoFin = 420, taxaJuros = 10.744, trMensal = 0.150, pctEntrada = 20,
      seguroMIP = 0.0116, seguroDFI = 0.00827, taxaAdm = 25.00;
    const entrada = valorImovel * (pctEntrada/100);
    const financiado = valorImovel - entrada;
    const amort = financiado / prazoFin;
    const taxaEfetivaMensal = Math.pow(1 + taxaJuros/100, 1/12) - 1 + trMensal/100;
    let custoTotal = 0;
    let parcelaInicialFinanciamento = 0;
    for(let k = 1; k <= prazoFin; k++){
      const saldo = financiado - (k-1)*amort;
      const parcela = amort + saldo*taxaEfetivaMensal + saldo*((seguroMIP+seguroDFI)/100) + taxaAdm;
      custoTotal += parcela;
      if(k === 1) parcelaInicialFinanciamento = parcela;
    }
    return { custoTotalFinanciamento: custoTotal, parcelaInicialFinanciamento, entrada };
  }

  function calcularPrazoGrupo(credito){
    if(credito <= 150000) return 180;
    if(credito <= 450000) return 200;
    if(credito <= 1000000) return 220;
    return 240;
  }

  function montarInputs(credito){
    const prazoGrupo = calcularPrazoGrupo(credito);

    return {
      credito, taxaAdm: 0.22, fundoReserva: 0.01, prazoGrupo,
      correcaoCredito: 0.05, parcelasRestantes: prazoGrupo,
      parcelasPagasAtéContemplar: 30, meiaParcela: "MEIA",
      abateOuRatea: "RATEAR", tipoLance: "SORTEIO", valorLanceLivre: 0,
      usaEmbutido: "NÃO", abatimentoLance: "REDUZIR PARCELA",
      tipoSeguro: "NENHUM", vendeCarta: "NÃO", percentualRecompra: 0.20,
      txInvestimentoComparativo: 0.01, retornoAluguelMes: 0.005, correcaoImovelAno: 0.06
    };
  }
