// A made-up rider, written in the export's own format so it takes the same path as a real file.
export function sampleCsv(year = 2026, seed = 7) {
  let s = seed
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)]
  const time = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')}${m < 720 ? 'am' : 'pm'}`
  const out = [], M = 'King County Metro', ST = 'Sound Transit', F = 'Washington State Ferries'
  const bus = () => rnd() < .3 ? pick([4302, 4304, 4307]) : 4300 + Math.floor(rnd() * 110), hyb = () => 7001 + Math.floor(rnd() * 199)
  const add = (d, m, line, agency, act) => { const t = new Date(year, 0, 1 + d); out.push([d * 1440 + m, `"${t.getMonth() + 1}/${t.getDate()}/${year}","${time(m)}","${line}","${agency}","${act}","$0.00","$20.00"`]) }
  const ride = (n, x) => `${x || 'Boarding, PugetPass $3.00, Pass valid until 2/1/27'}\nBus number: ${n}`
  for (let d = 4; d < 350; d++) {
    const w = new Date(year, 0, 1 + d).getDay(), j = r => Math.floor((rnd() + rnd() - 1) * r)
    if (w > 0 && w < 6 && rnd() < .66 && !(d > 180 && d < 195)) {
      const seven = rnd() < .7
      add(d, 505 + j(50), seven ? 'Line: 7 Rainier Beach - Downtown Seattle, Stop: Rainier Ave S & S Alaska St' : 'Line: Link Light Rail, Stop: Columbia City Station', seven ? M : ST, seven ? ride(bus()) : 'Boarding, PugetPass $3.00\nDevice number: 10001')
      add(d, 1040 + j(70), seven ? 'Line: 7 Rainier Beach - Downtown Seattle, Stop: 3rd Ave & Pine St' : 'Line: Link Light Rail, Stop: Westlake Station', seven ? M : ST, seven ? ride(bus()) : 'Boarding, PugetPass $3.00\nDevice number: 10002')
    }
    if (rnd() < .13) add(d, 700 + j(300), pick(['Line: 8 Seattle Center - Capitol Hill - Rainier Beach, Stop: Broadway E & E Harrison St', 'Line: C Line Alaska Junction - Downtown Seattle, Stop: California Ave SW & SW Alaska St', 'Line: KCM Bus', 'Line: 62 Sand Point - Downtown Seattle, Stop: Fremont Ave N & N 34th St', 'Line: 44 Ballard - Wallingford - U District, Stop: NW Market St & Ballard Ave NW', 'Line: 49 U District - Downtown Seattle, Stop: Univ Way NE & NE 45th St', 'Line: E Line Aurora Village Transit Center - Downtown Seattle, Stop: Aurora Ave N & N 46th St', 'Line: 36 Othello Station - Beacon Hill - Downtown Seattle, Stop: S Jackson St & 5th Ave S']), M, ride(hyb()))
    if (w === 6 && rnd() < .16) add(d, 640 + j(90), 'Line: Seattle - Bainbridge Island, Stop: WSF', F, 'Boarding, E-purse, Bus number: ')
  }
  return ['"Date","Time","Location","Agency","Activity","+/-","Balance"', ...out.sort((a, b) => b[0] - a[0]).map(x => x[1])].join('\n')
}
