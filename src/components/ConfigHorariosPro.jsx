import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

const DIAS_LABEL = { lunes:'Lunes', martes:'Martes', miercoles:'Miércoles', jueves:'Jueves', viernes:'Viernes', sabado:'Sábado', domingo:'Domingo' }
const DIAS_ORDEN = ['lunes','martes','miercoles','jueves','viernes','sabado','domingo']

const DEFAULT = {
  lunes: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:true}],
  martes: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:true}],
  miercoles: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:true}],
  jueves: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:true}],
  viernes: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:false}],
  sabado: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'18:00',duracion:30,activo:false}],
  domingo: [{inicio:'08:00',fin:'12:00',duracion:30,activo:false},{inicio:'16:00',fin:'20:00',duracion:30,activo:false}],
}

export default function ConfigHorariosPro({ onConfigChange }) {
  const [config, setConfig] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [ok, setOk] = useState(null)

  useEffect(()=>{ cargar() },[])

  const cargar = async () => {
    // 1. Intentar Supabase
    const { data, error } = await supabase.from('configuracion_horarios').select('config').eq('id',1).single()
    
    if(data?.config && Object.keys(data.config).length > 0){
      // Merge con DEFAULT por si falta algún día (como te pasó con sábado)
      const merged = { ...DEFAULT, ...data.config }
      DIAS_ORDEN.forEach(dia=>{
        if(!merged[dia] || merged[dia].length < 2){
          merged[dia] = DEFAULT[dia]
        }
      })
      setConfig(merged)
      onConfigChange?.(merged)
      localStorage.setItem('bdr_horarios', JSON.stringify(merged))
    } else {
      // 2. Si no hay nada en Supabase, probar localStorage o DEFAULT
      const local = localStorage.getItem('bdr_horarios')
      if(local){
        const parsed = JSON.parse(local)
        setConfig(parsed)
        onConfigChange?.(parsed)
      } else {
        setConfig(DEFAULT)
        onConfigChange?.(DEFAULT)
        // Crear fila en Supabase para que no se borre más
        await supabase.from('configuracion_horarios').upsert({ id:1, config: DEFAULT })
      }
    }
  }

  const toggle = (dia, idx) => {
    const nuevo = JSON.parse(JSON.stringify(config))
    nuevo[dia][idx].activo = !nuevo[dia][idx].activo
    setConfig(nuevo)
  }

  const cambiarHora = (dia, idx, campo, valor) => {
    const nuevo = JSON.parse(JSON.stringify(config))
    nuevo[dia][idx][campo] = valor
    setConfig(nuevo)
  }

  const guardar = async () => {
    setGuardando(true)
    const { error } = await supabase.from('configuracion_horarios').upsert({ id:1, config }, { onConflict: 'id' })
    
    if(!error){
      localStorage.setItem('bdr_horarios', JSON.stringify(config))
      onConfigChange?.(config)
      setOk('¡Horarios guardados! ✅ El sábado y todo queda guardado')
      setTimeout(()=>setOk(null),3000)
    } else {
      // Fallback
      localStorage.setItem('bdr_horarios', JSON.stringify(config))
      onConfigChange?.(config)
      setOk(`Guardado local (Error Supabase: ${error.message})`)
      setTimeout(()=>setOk(null),4000)
    }
    setGuardando(false)
  }

  if(!config) return <div className="bg-white p-6 rounded-2xl border">Cargando configuración...</div>

  return (
    <div className="space-y-4">
      {ok && <div className="bg-green-600 text-white px-4 py-3 rounded-xl font-bold text-sm">{ok}</div>}
      <div className="bg-white p-6 rounded-2xl border">
        <h2 className="font-black text-[#1e315f] text-lg">Configuración de Horarios</h2>
        <p className="text-xs text-slate-500 mt-1">Activá o desactivá mañana y tarde por día. Se guarda en Supabase y no se borra al actualizar.</p>
      </div>
      {DIAS_ORDEN.map(dia=>(
        <div key={dia} className="bg-white p-4 rounded-2xl border">
          <div className="flex justify-between items-center mb-3">
            <div className="font-black text-[#1e315f] capitalize">{DIAS_LABEL[dia]}</div>
            <span className={`text-[10px] px-2 py-1 rounded-full font-black ${config[dia]?.some(b=>b.activo)? 'bg-emerald-100 text-emerald-700':'bg-slate-100 text-slate-500'}`}>{config[dia]?.some(b=>b.activo)? 'ACTIVO':'INACTIVO'}</span>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {config[dia]?.map((bloque, idx)=>(
              <div key={idx} className={`p-3 rounded-xl border-2 flex flex-col gap-2 ${bloque.activo? 'border-[#1e315f] bg-blue-50/50':'border-slate-200 bg-slate-50 opacity-60'}`}>
                <div className="flex justify-between items-center">
                  <span className="text-xs font-black tracking-widest">{idx===0?'MAÑANA':'TARDE'}</span>
                  <button onClick={()=>toggle(dia, idx)} className={`text-[11px] px-3 py-1 rounded-full font-bold transition ${bloque.activo? 'bg-[#1e315f] text-white':'bg-slate-300 text-slate-600'}`}>{bloque.activo?'ACTIVO':'INACTIVO'}</button>
                </div>
                <div className="flex gap-2">
                  <div className="flex-1"><label className="text-[10px] text-slate-400 font-bold">Inicio</label><input type="time" value={bloque.inicio} onChange={e=>cambiarHora(dia, idx, 'inicio', e.target.value)} className="w-full border p-2 rounded-lg text-sm"/></div>
                  <div className="flex-1"><label className="text-[10px] text-slate-400 font-bold">Fin</label><input type="time" value={bloque.fin} onChange={e=>cambiarHora(dia, idx, 'fin', e.target.value)} className="w-full border p-2 rounded-lg text-sm"/></div>
                  <div className="w-[80px]"><label className="text-[10px] text-slate-400 font-bold">Cada</label><select value={bloque.duracion} onChange={e=>cambiarHora(dia, idx, 'duracion', parseInt(e.target.value))} className="w-full border p-2 rounded-lg text-sm"><option value={15}>15m</option><option value={20}>20m</option><option value={30}>30m</option><option value={45}>45m</option><option value={60}>60m</option></select></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <button onClick={guardar} disabled={guardando} className="w-full bg-[#1e315f] text-white p-4 rounded-2xl font-black text-sm hover:bg-[#2a4a8a] shadow-lg">
        {guardando?'Guardando...':'💾 Guardar Horarios'}
      </button>
      <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-[11px] text-amber-800">
        <b>Tip:</b> Si activás el sábado mañana, guardá y actualizá la página para probar. Ahora ya queda guardado para siempre.
      </div>
    </div>
  )
}