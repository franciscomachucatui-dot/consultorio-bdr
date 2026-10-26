import { useState, useEffect } from 'react'

const PERM_SUP = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28]
const PERM_INF = [48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]
const TEMP_SUP = [55,54,53,52,51,61,62,63,64,65]
const TEMP_INF = [85,84,83,82,81,71,72,73,74,75]

const SIMBOLOS = {
  caries: { icono: '●', label: 'CARIES', total: false },
  extraer: { icono: '=', label: 'A EXTRAER', total: true },
  ausente: { icono: 'X', label: 'DIENTE AUSENTE', total: true },
  paradentosis: { icono: 'PD', label: 'PARADENTOSIS', total: true },
  corona: { icono: 'O', label: 'CORONA', total: true },
  perno: { icono: 'PN', label: 'PERNO MUÑON', total: true },
  fija: { icono: '—', label: 'PROTESIS FIJA', total: true },
  removible: { icono: '☐', label: 'PROTESIS REMOVIBLE', total: true },
}

function Diente({ n, data, onChange }) {
  const caras = [
    { k: 'vestibular', t: 'VESTIBULAR', c: 'top-0 left-[12px] w-[18px] h-[11px]' },
    { k: 'palatino', t: 'PALATINO / LINGUAL', c: 'bottom-0 left-[12px] w-[18px] h-[11px]' },
    { k: 'mesial', t: 'MESIAL', c: 'left-0 top-[12px] w-[11px] h-[18px]' },
    { k: 'distal', t: 'DISTAL', c: 'right-0 top-[12px] w-[11px] h-[18px]' },
    { k: 'oclusal', t: 'OCLUSAL / INCISAL', c: 'left-[12px] top-[12px] w-[18px] h-[18px]' },
  ]
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[42px] h-[42px] border border-black bg-white group">
        <svg viewBox="0 0 42 42" className="absolute inset-0 w-full h-full pointer-events-none">
          <polygon points="0,0 42,0 29,12 13,12" fill="none" stroke="black" strokeWidth="0.8" />
          <polygon points="0,42 42,42 29,30 13,30" fill="none" stroke="black" strokeWidth="0.8" />
          <polygon points="0,0 0,42 12,30 12,12" fill="none" stroke="black" strokeWidth="0.8" />
          <polygon points="42,0 42,42 30,30 30,12" fill="none" stroke="black" strokeWidth="0.8" />
          <rect x="12" y="12" width="18" height="18" fill="none" stroke="black" strokeWidth="0.8" />
        </svg>
        {caras.map(x => {
          const val = data?.[x.k]
          return (
            <button key={x.k} title={`${x.t} - Pieza ${n}`} onClick={() => onChange(n, x.k)}
              className={`absolute flex items-center justify-center hover:bg-yellow-200/60 ${x.c}`}
              style={{ backgroundColor: val? (val.color === 'rojo'? '#ef444433' : '#2563eb33') : 'transparent' }}>
              {val && <span className={`text-[12px] font-black ${val.color === 'rojo'? 'text-red-600' : 'text-blue-700'}`}>{val.icono}</span>}
            </button>
          )
        })}
        {data?.total && (
          <div className="absolute inset-0 bg-white/90 flex items-center justify-center border-2 border-black">
            <span className={`text-[11px] font-black ${data.total.color === 'rojo'? 'text-red-600' : 'text-blue-700'}`}>{data.total.icono}</span>
          </div>
        )}
      </div>
      <span className="text-[9px]">{n}</span>
    </div>
  )
}

export default function FichaOdontologica({ odontogramaGuardado, setOdontograma }) {
  const [ficha, setFicha] = useState(odontogramaGuardado || {})
  const [tipo, setTipo] = useState('caries')
  const [color, setColor] = useState('rojo')

  useEffect(() => {
    if (odontogramaGuardado) setFicha(odontogramaGuardado)
  }, [odontogramaGuardado])

  const handleChange = (n, cara) => {
    const simbolo = SIMBOLOS[tipo]
    setFicha(prev => {
      const copia = JSON.parse(JSON.stringify(prev))
      if (!copia[n]) copia[n] = {}

      if (simbolo.total) {
        // para ausente, corona, etc, se marca toda la pieza
        if (copia[n].total?.icono === simbolo.icono && copia[n].total?.color === color) delete copia[n].total
        else copia[n].total = { icono: simbolo.icono, label: simbolo.label, color }
      } else {
        if (copia[n][cara]?.icono === simbolo.icono && copia[n][cara]?.color === color) delete copia[n][cara]
        else copia[n][cara] = { icono: simbolo.icono, label: simbolo.label, color }
        if (Object.keys(copia[n]).length === 0) delete copia[n]
      }
      setOdontograma(copia) // guarda en Supabase
      return copia
    })
  }

  return (
    <div className="bg-white p-3 rounded-xl border">
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <div className="flex border rounded overflow-hidden">
          <button onClick={() => setColor('rojo')} className={`px-3 py-1.5 text-[11px] font-bold ${color === 'rojo'? 'bg-red-600 text-white' : 'bg-white'}`}>■ ROJO = Existente</button>
          <button onClick={() => setColor('azul')} className={`px-3 py-1.5 text-[11px] font-bold ${color === 'azul'? 'bg-blue-700 text-white' : 'bg-white'}`}>■ AZUL = Requerido/Pendiente</button>
        </div>
        <span className="text-[10px] text-slate-500">Click: pinta | Click de nuevo: borra | Tooltip: Distal/Mesial/Vestibular/Oclusal/Lingual</span>
      </div>

      <div className="flex flex-wrap gap-1 mb-3 p-2 bg-slate-50 border rounded">
        {Object.entries(SIMBOLOS).map(([k, v]) => (
          <button key={k} onClick={() => setTipo(k)} className={`px-2 py-1 text-[10px] border rounded font-bold flex items-center gap-1 ${tipo === k? 'bg-black text-white' : 'bg-white'}`}>
            <span className={color === 'rojo'? 'text-red-600' : 'text-blue-700'}>{v.icono}</span> {v.label}
          </button>
        ))}
      </div>

      <div className="flex gap-4">
        <div className="flex-1">
          <div className="flex justify-between border-b border-black pb-2 mb-2">
            <div className="flex gap-1">{PERM_SUP.slice(0, 8).map(n => <Diente key={n} n={n} data={ficha[n]} onChange={handleChange} />)}</div>
            <div className="w-px bg-black mx-1" />
            <div className="flex gap-1">{PERM_SUP.slice(8).map(n => <Diente key={n} n={n} data={ficha[n]} onChange={handleChange} />)}</div>
          </div>
          <div className="flex justify-between border-b border-black pb-2 mb-4">
            <div className="flex gap-1">{PERM_INF.slice(0, 8).map(n => <Diente key={n} n={n} data={ficha[n]} onChange={handleChange} />)}</div>
            <div className="w-px bg-black mx-1" />
            <div className="flex gap-1">{PERM_INF.slice(8).map(n => <Diente key={n} n={n} data={ficha[n]} onChange={handleChange} />)}</div>
          </div>
          <div className="flex justify-center gap-8">
            <div className="flex gap-1">{TEMP_SUP.slice(0, 5).map(n => <Diente key={n} n={n} data={ficha[n]} onChange={handleChange} />)}</div>
            <div className="w-px bg-black" />
            <div className="flex gap-1">{TEMP_SUP.slice(5).map(n => <Diente key={n} n={n} data={ficha[n]} onChange={handleChange} />)}</div>
          </div>
          <div className="flex justify-between text-[9px] font-bold mt-1"><span>DERECHA</span><span>IZQUIERDA</span></div>
          <div className="flex justify-center gap-8 border-t border-black pt-2 mt-1">
            <div className="flex gap-1">{TEMP_INF.slice(0, 5).map(n => <Diente key={n} n={n} data={ficha[n]} onChange={handleChange} />)}</div>
            <div className="w-px bg-black" />
            <div className="flex gap-1">{TEMP_INF.slice(5).map(n => <Diente key={n} n={n} data={ficha[n]} onChange={handleChange} />)}</div>
          </div>
        </div>

        <div className="w-[170px] text-[10px] border-l pl-3">
          <b>Referencias:</b><br />
          COLOR ROJO: Prestaciones existentes<br />
          COLOR AZUL: Prestaciones requeridas<br /><br />
          {Object.values(SIMBOLOS).map(s => <div key={s.label} className="flex justify-between"><span>{s.label}</span><span className="font-bold">{s.icono}</span></div>)}
        </div>
      </div>
    </div>
  )
}