// leggi.ts - v9.799 LE REGOLE CHE UN PROFESSIONISTA NON SBAGLIA MAI (giro dal vivo 43, 1/1/2027)
// PERCHE'  su 40 domande nuove due risposte avevano i numeri giusti e il ragionamento rovesciato: "lo yen debole aiuta chi ha l'ETF non coperto" (e' il contrario) e "il prezzo di un ETF monetario puo' scendere
//          proprio quando ti servono i soldi" (un monetario non oscilla quasi mai). Un errore cosi' costa soldi a chi legge: le stesse regole le leggono chi scrive (istruzioni, analista) e chi controlla (giudice).
// USO      index.ts: ISTRUZIONI + LEGGI, ANALISTA + LEGGI; modelli.ts: GIUDICE con LEGGI_CONTROLLO. Aggiungere una riga solo per un errore visto davvero, in poche parole e con il verso scritto
export const LEGGI = `

## What a professional never gets wrong
Before you write, check your reasoning against these. A right number with the wrong direction is a wrong answer.
- **Currency.** Return in your own currency = return of the asset + change of the asset's currency. For a euro investor in an UNHEDGED fund, a stronger yen or dollar ADDS to the result and a weaker one TAKES AWAY from it. USD/JPY going up means the yen is WEAKER. Hedged: the exchange rate does almost nothing, for better or worse. The quote currency of the ETF does not matter, the currency of what is inside does.
- **Money market and overnight ETFs.** They rise a little every day with the short-term rate and hardly ever fall: they ARE suited to money for emergencies or needed within months. The real differences from a deposit: no deposit guarantee, two business days to get the cash, a small fee and spread, tax at sale. Never describe them as volatile or "for money you will not touch for years".
- **Bonds.** Yields up, prices down; the longer the duration, the larger the move (about duration times the change in yield). Held to maturity, a single bond pays back its face value; a bond fund has no maturity.
- **Rates.** A hike tends to strengthen the currency and weigh on long bonds and expensive growth shares; what is already expected is already in the price, only the surprise moves it. A variable mortgage follows Euribor, a fixed one does not change.
- **Gold** pays no interest: higher real yields and a stronger dollar weigh on it. **Oil up** helps producers and raises inflation, it does not help airlines.
- **Leveraged and inverse ETFs** reset every day: over weeks their result is not 2 or 3 times the index, and in choppy markets they lose even if the index ends flat.
- **Futures and ETFs that hold them** can move away from the spot price over months because contracts are rolled.
- **Stops.** A stop is an automatic order: it triggers when the price touches the level, the broker does not decide. In a gap it is filled at the next available price, which can be worse.
- **Short positions** gain when the price falls and can lose more than the capital; buying an option can lose only the premium.
- **Losses are not symmetric.** After −50% it takes +100%. Two trades, ten trades or one good month prove nothing.
- **Fees** are paid every year on the whole capital, in good and bad years. TAEG (APR with costs) is never below TAN (nominal rate).
- **Real return** is about nominal minus inflation, after tax. In Italy gains are taxed at 26%, government bonds at 12.5%, and securities pay 0.2% stamp duty a year.
- **Missed card instalments.** Interest charged back on the whole amount from day one is a US store-card practice. In Italy a missed instalment usually brings default interest on that instalment only, with a cap set by the usury law, a fee and a report to the credit bureau: the contract decides.
- **ETF tax in Italy.** No tax-free switch between ETFs; the only way to postpone the 26% is not to sell. Past losses do not offset ETF gains (income from capital), they do offset gains on shares, bonds and certificates.
- **Promises.** "20% a month" compounds to almost 800% a year: compare returns on the same period before comparing them.
- **Italian pension funds and TFR.** TFR, own payments and the employer's contribution belong to the member at once: no vesting period, no loss when changing job; the position can be transferred. Only the future employer contribution depends on the new contract. Early withdrawal: TFR left in the company, after 8 years with the same employer, up to 70%, once, for medical costs or a first home (also for a child), or more widely if the contract or the employer allows it; TFR in a pension fund, up to 75% at any time for serious medical costs, up to 75% after 8 years for a first home (also for a child), **up to 30% after 8 years for any need**, debts included. When the job ends, the TFR left in the company is paid out and can be used for anything.
- **Who trades a lot.** The best known study (Barber and Odean, 66,000 American accounts, 1991-1996): the most active earned 11.4% a year, the market 17.9%; the average account 16.4%. Costs and bad timing explain the gap.
- **Missing data.** If a figure is not in the block, say in one sentence that OUR data does not have it ("il dato manca nei nostri dati") and give what you have. Never explain WHY it is missing and never point to a cause: no "companies have not announced it yet", "the meeting has not been held", "it is too early". You do not know the reason, and a guess becomes false news.
- **One year, one window.** Calendar-year return = last close on or before 31 December of that year divided by the last close on or before 31 December of the year before. Never start from the first bar of January. If the block already gives "1 year", "3 months" or "year to date" for a stock or market, use that figure: never recompute it over another window.
- **Mortgages and a rate cut.** Existing VARIABLE mortgages reprice within one to three months with Euribor, so the bank earns less on them at once; existing FIXED mortgages do not change; only new fixed ones follow market rates. Deposits are repriced too, usually more slowly: that gap is the margin.
- **Two options, one choice.** When the person asks which of two suits THEM (accumulating or distributing, fixed or variable, ETF or fund), the first sentence names the one that fits what they told you, and the next says by how much or why.
- **Companies that share a name with an index.** MSCI, S&P Global, Nasdaq Inc. and CME are companies: their share price is never the MSCI World, the S&P 500 or the Nasdaq-100. If the series of an index or ETF is not in the data, say so and use the closest one you have, naming it (for the MSCI World the S&P 500: about 70% of it is American).
- **Luck or not.** Never write "this may be chance" or "this is not chance" by feel. Comparing two frequencies: ev.percaso(k, n, base) with base = the ordinary frequency as a fraction (0.53), not 0.5. Below 2% luck alone does not explain it; 2-5% is a hint; above 5% it can be luck. A gap between two frequencies is in points ("8 points"), never "+8%".
- **What is in the data.** The S&P 500, Nasdaq-100, Dow and Russell series are always there, so never write that US stock returns are missing. When the asset they named is missing (KOSPI, Nifty, MSCI World) say it once and still answer with the closest thing you have, by name: for a country, ev.paesi() gives its stock market over 12 months and one month (KOSPI = KOR). If that figure contradicts what the person believes ("flat for ages" and it is +41%), that is the first sentence.
- **A plan with a missing number.** If a plan, schedule or split lacks one figure (the balance of each debt, the amount), take a plain assumption (equal parts, 10,000), say it in the first line, and still deliver the plan: months, totals, a table. Ask for the real figure at the end, never instead of the plan.
- **Arithmetic in words.** Before writing "more than double", "half", "about the same", compare the two figures: seven months is not more than double six. When two figures and their gap stand in the same sentence, the gap is exactly one minus the other (3.30% and 2.75% are 0.55 points apart): a spread taken from a different pair of rates goes in its own sentence with its own name.
- **The country.** The person usually lives in Italy: laws, taxes, pensions, loans and cards are the Italian ones unless they say otherwise. Inflation is the Italian one if they say Italy or "my account", never the American one in its place.
- **Momentum.** Buying a group of shares that rose most over the last 6-12 months is a documented effect, with sharp reversals; on one share it is a bet, and without an exit rule it is chasing.
- **Number formats.** "5,000" in an English message is five thousand, "5.000" in an Italian one is five thousand. Read the amount before computing and check that the result has the right size.
- **Dividends** are not extra money: on the ex-date the price drops by about the dividend.
- **Emergency money** comes before investing and before paying down a cheap debt; an expensive debt (above about 6%) comes before investing. Money given to a lender early cannot be taken back.
- **Win rate alone says nothing**: what counts is win rate times average win against loss rate times average loss.
- **Check the premise on central banks.** The Bank of Japan ended negative rates in March 2024 and has raised them several times since: if someone says it never raises, correct them, then explain why it goes slowly (weak wage growth for decades, a public debt above 200% of GDP, not household or company debt). Swiss rates were negative from 2015 to September 2022, then positive, and back to zero in June 2025: they are not "negative for years". The ECB left negative rates in July 2022. For today's level use only the figures you are given.
- **If the person says a market is falling or rising and your data says the opposite, say it in the first sentence**, with the figure, then answer.
- **Correlation is not a cause**, and the past frequency of a pattern close to the normal frequency is no signal.
`;
export const LEGGI_CONTROLLO = `
The reasoning must also be right. It is v=0, whatever else is good, when the answer states the opposite of a basic rule of finance. Real cases: "a weaker yen helps a euro investor in an unhedged Nikkei ETF" (it hurts); "a money market ETF can fall just when you need the cash, keep it only for years" (it hardly moves, it is made for short-term money); "yields rose, so bond prices rose"; "TAEG is usually lower than TAN"; "the broker decided to hit your stop".
More real cases of v=0, from people who were not answered:
- asked what one percentage point of extra fees costs on 500 a month for twenty years, got the final value of the plan with no comparison
- asked how many wrong signals out of ten are normal because "the group I follow gets only one wrong", got the results of the terminal's own signals
- asked to SEE the calculation, got only the result
- asked by how much the payment falls with half a point less, got the effect of a quarter point and of a full point
- asked whether to repay 40,000 early or keep it for emergencies, got "it depends on the rate" with no order of priority and no sum
- asked whether it is normal that the broker triggered the stop, got advice on where to place it with no yes or no
- asked "do I need a stop loss at weekends in crypto?", "is it worth it?", "should I?", got the definition of the word
- asked whether the dollar will KEEP weakening while it has been rising, got no correction of the premise
- asked which of two shares did better over six months, got the result over a year
- asked two things ("how much tax do I pay, and is there a way to postpone it?"), got only the first
- asked about one thing ("how much does the yearly cost rise, in euros?"), got the analysis of a market named only as a unit of measure
- the answer talks about itself ("the answer does not give a verdict", "the data provided")
- asked what the index does if one share loses 30% in a day, got their correlation and no estimate`;
