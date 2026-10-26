import { useState, useMemo } from 'react'
import { supabase } from '../supabaseClient'

const DIAS = ['domingo','lunes','martes','miercoles','jueves','viernes','sabado']
const CONFIG_DEFAULT = {
  lunes: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:true}],
  martes: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:true}],
  miercoles: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:true}],
  jueves: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:true}],
  viernes: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true},{inicio:'16:00',fin:'20:00',duracion:30,activo:false}],
  sabado: [{inicio:'08:00',fin:'12:00',duracion:30,activo:true}],
  domingo: [{inicio:'08:00',fin:'12:00',duracion:30,activo:false}],
}

function generarSlots(diaConfig) {
  const slots = []
  if(!diaConfig) return []
  diaConfig.forEach(bloque => {
    if(!bloque.activo) return
    let [h,m] = bloque.inicio.split(':').map(Number)
    let [fh,fm] = bloque.fin.split(':').map(Number)
    let cur = h*60+m
    let fin = fh*60+fm
    while(cur + bloque.duracion <= fin){
      const hh = String(Math.floor(cur/60)).padStart(2,'0')
      const mm = String(cur%60).padStart(2,'0')
      slots.push(`${hh}:${mm}`)
      cur += bloque.duracion
    }
  })
  return [...new Set(slots)].sort()
}

function getInfoTurno(turno){
  const nombre = turno.pacientes?.apellido ? `${turno.pacientes.apellido} ${turno.pacientes.nombres}` : (turno.nombre || 'Paciente')
  const telefono = turno.pacientes?.telefono || turno.telefono || ''
  const esOnline = turno.origen==='online' || !turno.pacientes
  return { nombre, telefono, esOnline }
}

function mensajeRecordatorio(turno, fecha){
  const { nombre } = getInfoTurno(turno)
  const [y,m,d] = fecha.split('-')
  const hora = String(turno.hora).slice(0,5)
  const primerNombre = nombre.split(' ')[1] || nombre.split(' ')[0] || nombre
  return `Hola ${primerNombre}! 😊 Soy Dra. Rocio del Consultorio Odontologico\n\nTe recuerdo tu turno:\n📅 ${d}/${m}/${y} a las ${hora}\n📍 Corrientes\n\nPor favor confirma con un OK ✅\n\nSi no podes venir avisanos al 3795157015\nMuchas gracias!`
}

function mensajeReprogramado(nombre, fechaNueva, horaNueva){
  const [y,m,d] = fechaNueva.split('-')
  const primerNombre = nombre.split(' ')[1] || nombre.split(' ')[0] || nombre
  return `Hola ${primerNombre}! 😊 Soy Dra. Rocio del Consultorio Odontologico\n\nTe aviso que tu turno fue REPROGRAMADO:\n\n📅 Nueva fecha: ${d}/${m}/${y} a las ${horaNueva}\n📍 Corrientes\n\n¿Me confirmas por favor con un OK ✅?\n\nSi no podes en ese horario avisame al 3795157015\n¡Gracias!`
}

function mensajeCancelado(nombre, fecha){
  const [y,m,d] = fecha.split('-')
  const primerNombre = nombre.split(' ')[1] || nombre.split(' ')[0] || nombre
  return `Hola ${primerNombre}! 😊 Soy Dra. Rocio del Consultorio Odontologico\n\nTe aviso que tu turno del ${d}/${m}/${y} fue CANCELADO.\n\nSi querés reprogramarlo escribime al 3795157015\n¡Gracias!`
}

export default function AgendaPro({ turnos, pacientes, fechaAgenda, setFechaAgenda, onRefresh, onVerPaciente, configExterna }) {
  const [buscando, setBuscando] = useState('')
  const [pacienteSel, setPacienteSel] = useState(null)
  const [toast, setToast] = useState(null)
  const [modal, setModal] = useState(null)
  const [reprogData, setReprogData] = useState({ fecha: '', hora: '' })

  const fechaObj = new Date(fechaAgenda+'T12:00:00')
  const diaSemana = DIAS[fechaObj.getDay()]
  const CONFIG_A_USAR = configExterna || CONFIG_DEFAULT
  const configDia = CONFIG_A_USAR[diaSemana] || []
  const slots = useMemo(()=> generarSlots(configDia), [fechaAgenda, configExterna, JSON.stringify(CONFIG_A_USAR)])

  const turnosDelDia = turnos.filter(t=> t.fecha === fechaAgenda)
  const turnosEnGrilla = turnosDelDia.filter(t=> slots.includes(String(t.hora).slice(0,5)))
  const turnosFueraHorario = turnosDelDia.filter(t=> !slots.includes(String(t.hora).slice(0,5)))

  const mañana = new Date(fechaObj); mañana.setDate(mañana.getDate()+1)
  const fechaMañana = mañana.toISOString().slice(0,10)
  const turnosMañana = turnos.filter(t=> t.fecha===fechaMañana && t.estado!=='cancelado')

  const showToast = (msg) => { setToast(msg); setTimeout(()=>setToast(null),3500) }

  const guardarTurno = async (hora) => {
    if(!pacienteSel) return showToast('Selecciona un paciente primero')
    const yaExiste = turnos.some(t=> t.fecha===fechaAgenda && String(t.hora).slice(0,5)===hora)
    if(yaExiste) return showToast('Ese horario ya esta ocupado')
    const { error } = await supabase.from('turnos').insert([{ fecha: fechaAgenda, hora: hora+':00', paciente_id: pacienteSel.id, motivo: 'Consulta', estado: 'confirmado' }])
    if(!error){ onRefresh(); showToast(`Turno ${hora} para ${pacienteSel.apellido} guardado!`) }
  }
  
  const cambiarEstado = async (id, nuevoEstado) => {
    if(nuevoEstado === 'reprogramado'){
      const turno = turnos.find(t=> t.id===id)
      return abrirReprogramar(turno)
    }
    const turno = turnos.find(t=> t.id===id)
    const { error } = await supabase.from('turnos').update({ estado: nuevoEstado }).eq('id', id)
    if(!error){ 
      onRefresh(); 
      showToast(`Turno marcado como ${nuevoEstado.toUpperCase()}`)

      // WHATSAPP AUTOMATICO SI CANCELAS
      if(nuevoEstado === 'cancelado' && turno){
        const { nombre, telefono } = getInfoTurno(turno)
        if(telefono){
          const telLimpio = telefono.replace(/[^0-9]/g,'')
          const msg = mensajeCancelado(nombre, turno.fecha)
          setTimeout(()=> window.open(`https://wa.me/549${telLimpio}?text=${encodeURIComponent(msg)}`, '_blank'), 600)
        }
      }
    }
  }

  const abrirReprogramar = (turno) => {
    const proxFecha = new Date(turno.fecha+'T12:00:00')
    proxFecha.setDate(proxFecha.getDate()+1)
    const fechaSugerida = proxFecha.toISOString().slice(0,10)
    setReprogData({ fecha: fechaSugerida, hora: String(turno.hora).slice(0,5) })
    setModal({ tipo: 'reprogramar', turno })
  }

  const slotsReprog = useMemo(()=>{
    if(!reprogData.fecha) return []
    const d = new Date(reprogData.fecha+'T12:00:00')
    const dia = DIAS[d.getDay()]
    const cfg = CONFIG_A_USAR[dia] || []
    return generarSlots(cfg)
  }, [reprogData.fecha, CONFIG_A_USAR])

  const ejecutarReprogramar = async () => {
    if(!modal?.turno || !reprogData.fecha || !reprogData.hora) return showToast('Elegi fecha y hora')
    const ocupado = turnos.some(t=> t.fecha===reprogData.fecha && String(t.hora).slice(0,5)===reprogData.hora && t.id!==modal.turno.id && t.estado!=='cancelado')
    if(ocupado) return showToast('Ese horario ya esta ocupado')

    const { error } = await supabase.from('turnos').update({ 
      fecha: reprogData.fecha, 
      hora: reprogData.hora+':00', 
      estado: 'reprogramado' 
    }).eq('id', modal.turno.id)

    if(!error){
      const turnoOrig = modal.turno
      setModal(null)
      setFechaAgenda(reprogData.fecha)
      onRefresh()
      showToast(`Reprogramado al ${reprogData.fecha.split('-').reverse().join('/')} a las ${reprogData.hora}`)

      // === WHATSAPP AUTOMATICO REPROGRAMADO ===
      const { nombre, telefono } = getInfoTurno(turnoOrig)
      if(telefono){
        const telLimpio = telefono.replace(/[^0-9]/g,'')
        const msg = mensajeReprogramado(nombre, reprogData.fecha, reprogData.hora)
        setTimeout(()=> window.open(`https://wa.me/549${telLimpio}?text=${encodeURIComponent(msg)}`, '_blank'), 700)
      }
    } else showToast(error.message)
  }

  const confirmarBorrar = (id) => setModal({ tipo: 'borrar', id })
  const ejecutarBorrar = async () => {
    await supabase.from('turnos').delete().eq('id', modal.id)
    setModal(null); onRefresh(); showToast('Turno eliminado definitivo')
  }

  const enviarWA = (turno, fecha=fechaAgenda) => {
    const { telefono } = getInfoTurno(turno)
    if(!telefono) return showToast('Este paciente no tiene WhatsApp cargado')
    const telLimpio = telefono.replace(/[^0-9]/g,'')
    const msg = mensajeRecordatorio(turno, fecha)
    window.open(`https://wa.me/549${telLimpio}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  const confirmarRecordatorios = () => {
    if(turnosMañana.length===0) return showToast('No hay turnos mañana')
    setModal({ tipo: 'recordatorios' })
  }
  const ejecutarRecordatorios = () => {
    setModal(null)
    turnosMañana.forEach((t, i)=> setTimeout(()=> enviarWA(t, fechaMañana), i*1200))
    showToast(`Enviando ${turnosMañana.length} recordatorios...`)
  }

  const pacientesFiltrados = pacientes.filter(p=> `${p.apellido} ${p.nombres} ${p.dni}`.toLowerCase().includes(buscando.toLowerCase())).slice(0,5)
  const estadoColor = (estado) => {
    if(estado==='atendido' || estado==='completado') return 'bg-emerald-600'
    if(estado==='cancelado') return 'bg-red-600'
    if(estado==='reprogramado') return 'bg-amber-500'
    return 'bg-[#1e315f]'
  }

  return (
    <div className="space-y-4">
      {toast && <div className="fixed top-4 right-4 z-[999] bg-[#1e315f] text-white px-5 py-3 rounded-2xl shadow-xl text-sm font-bold animate-bounce">{toast}</div>}

      {modal && (
        <div className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl p-6 max-w-sm w-full">
            {modal.tipo==='borrar' && <>
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center text-xl mx-auto mb-3">🗑️</div>
              <h3 className="font-bold text-center text-lg">¿Eliminar definitivo?</h3>
              <p className="text-sm text-slate-500 text-center mt-1">Si querés que cuente en estadísticas, marcalo como CANCELADO.</p>
              <div className="flex gap-2 mt-5"><button onClick={()=>setModal(null)} className="flex-1 bg-slate-100 p-3 rounded-xl font-bold text-sm">Volver</button><button onClick={ejecutarBorrar} className="flex-1 bg-red-600 text-white p-3 rounded-xl font-bold text-sm">Si, borrar</button></div>
            </>}
            {modal.tipo==='recordatorios' && <>
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-xl mx-auto mb-3">📲</div>
              <h3 className="font-bold text-center text-lg">Enviar recordatorios</h3>
              <p className="text-sm text-slate-600 text-center mt-2">Vas a enviar <b>{turnosMañana.length} recordatorio{turnosMañana.length>1?'s':''}</b> de mañana<br/><span className="text-xs bg-slate-100 px-2 py-1 rounded-lg font-mono">{fechaMañana.split('-').reverse().join('/')}</span></p>
              <div className="flex gap-2 mt-5"><button onClick={()=>setModal(null)} className="flex-1 bg-slate-100 p-3 rounded-xl font-bold text-sm">Cancelar</button><button onClick={ejecutarRecordatorios} className="flex-1 bg-green-600 text-white p-3 rounded-xl font-bold text-sm">✅ Enviar ahora</button></div>
            </>}
            {modal.tipo==='reprogramar' && <>
              <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center text-xl mx-auto mb-3">🔄</div>
              <h3 className="font-bold text-center text-lg">Reprogramar turno</h3>
              <p className="text-sm text-slate-600 text-center mt-1">
                <b>{getInfoTurno(modal.turno).nombre}</b><br/>
                <span className="text-xs">{modal.turno.fecha.split('-').reverse().join('/')} - {String(modal.turno.hora).slice(0,5)}</span>
              </p>
              <div className="space-y-3 mt-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-400">NUEVA FECHA</label>
                  <input type="date" value={reprogData.fecha} onChange={e=>setReprogData({...reprogData, fecha: e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400">NUEVA HORA ({slotsReprog.length} huecos)</label>
                  <select value={reprogData.hora} onChange={e=>setReprogData({...reprogData, hora: e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1">
                    {slotsReprog.map(h=>{
                      const ocupado = turnos.some(t=> t.fecha===reprogData.fecha && String(t.hora).slice(0,5)===h && t.id!==modal.turno.id && t.estado!=='cancelado')
                      return <option key={h} value={h} disabled={ocupado}>{h} {ocupado? '(ocupado)': ''}</option>
                    })}
                  </select>
                </div>
              </div>
              <div className="flex gap-2 mt-5"><button onClick={()=>setModal(null)} className="flex-1 bg-slate-100 p-3 rounded-xl font-bold text-sm">Cancelar</button><button onClick={ejecutarReprogramar} className="flex-1 bg-amber-500 text-white p-3 rounded-xl font-bold text-sm">Mover + WA</button></div>
            </>}
          </div>
        </div>
      )}

      <div className="bg-white p-4 rounded-2xl border flex flex-wrap gap-4 items-end">
        <div><label className="text-[11px] font-bold text-slate-400">FECHA AGENDA</label><input type="date" value={fechaAgenda} onChange={e=>setFechaAgenda(e.target.value)} className="block border p-2.5 rounded-xl text-sm mt-1"/></div>
        <div className="text-sm"><div className="text-[11px] font-bold text-slate-400">DIA</div><div className="font-bold text-[#1e315f] capitalize mt-1">{diaSemana} • {slots.length - turnosEnGrilla.length} Huecos Libres • {turnosEnGrilla.length} Ocupados</div></div>
        <div className="ml-auto flex gap-2">
          <button onClick={()=>setFechaAgenda(new Date().toLocaleDateString('en-CA'))} className="text-xs bg-slate-100 px-3 py-2 rounded-xl font-bold">Hoy</button>
          <button onClick={()=>setFechaAgenda(fechaMañana)} className="text-xs bg-slate-100 px-3 py-2 rounded-xl font-bold">Mañana ({turnosMañana.length})</button>
          {turnosMañana.length>0 && <button onClick={confirmarRecordatorios} className="text-xs bg-green-600 text-white px-4 py-2 rounded-xl font-bold hover:bg-green-700 shadow">📲 Recordatorios mañana</button>}
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border">
        <label className="text-[11px] font-bold text-slate-400">ASIGNAR TURNO A:</label>
        <div className="flex gap-2 mt-1">
          <input placeholder="Buscar paciente por apellido..." value={buscando} onChange={e=>setBuscando(e.target.value)} className="flex-1 border p-2.5 rounded-xl text-sm"/>
          {pacienteSel && <div className="bg-[#1e315f] text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2">{pacienteSel.apellido} <button onClick={()=>setPacienteSel(null)} className="bg-white/20 rounded px-1">x</button></div>}
        </div>
        {buscando && !pacienteSel && <div className="mt-2 border rounded-xl overflow-hidden">{pacientesFiltrados.map(p=><button key={p.id} onClick={()=>{setPacienteSel(p); setBuscando('')}} className="w-full text-left p-2 hover:bg-slate-50 text-sm"><b>{p.apellido} {p.nombres}</b> <span className="text-slate-400">{p.dni}</span></button>)}</div>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {slots.map(hora => {
          const turno = turnosDelDia.find(t=> String(t.hora).slice(0,5)===hora)
          if(turno){
            const { nombre, telefono, esOnline } = getInfoTurno(turno)
            const obra = turno.pacientes?.obra_social || turno.obra_social || ''
            const estado = turno.estado || 'confirmado'
            return (
              <div key={hora} className={`${estadoColor(estado)} ${esOnline ? 'ring-2 ring-green-300' : ''} text-white p-3 rounded-2xl flex flex-col gap-2`}>
                <div className="flex justify-between items-start">
                  <div className="flex-1 min-w-0"><div className="flex items-center gap-2"><span className="text-xs opacity-70 font-mono">{hora}</span>{esOnline && <span className="text-[9px] bg-white text-green-700 px-1.5 py-0.5 rounded-full font-bold">ONLINE</span>}<span className="text-[9px] bg-white/20 px-1.5 py-0.5 rounded-full font-bold uppercase">{estado}</span></div><div className="font-bold text-sm truncate mt-1">{nombre}</div><div className="text-[11px] opacity-80 truncate">{turno.motivo} • {telefono} {obra && `• ${obra}`}</div></div>
                  <div className="flex flex-col gap-1 ml-2">
                    {telefono && <button onClick={()=>enviarWA(turno)} className="text-[10px] bg-green-500 text-white px-2 py-1 rounded-lg font-bold">WA</button>}
                    {turno.paciente_id && <button onClick={()=>onVerPaciente(turno.paciente_id)} className="text-[10px] bg-white text-[#1e315f] px-2 py-1 rounded-lg font-bold">Ficha</button>}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1 mt-1">
                  <button onClick={()=>cambiarEstado(turno.id,'atendido')} className={`text-[10px] py-1.5 rounded-lg font-bold ${estado==='atendido'?'bg-white text-emerald-700':'bg-white/20 hover:bg-white/30'}`}>✅ Atendido</button>
                  <button onClick={()=>cambiarEstado(turno.id,'cancelado')} className={`text-[10px] py-1.5 rounded-lg font-bold ${estado==='cancelado'?'bg-white text-red-700':'bg-white/20 hover:bg-white/30'}`}>❌ Canc.</button>
                  <button onClick={()=>cambiarEstado(turno.id,'reprogramado')} className={`text-[10px] py-1.5 rounded-lg font-bold bg-white/20 hover:bg-white/30`}>🔄 Reprog.</button>
                  <button onClick={()=>confirmarBorrar(turno.id)} className="text-[10px] py-1.5 rounded-lg bg-black/20 hover:bg-black/30">🗑️</button>
                </div>
              </div>
            )
          } else {
            return <button key={hora} onClick={()=>guardarTurno(hora)} disabled={!pacienteSel} className={`border-2 border-dashed p-4 rounded-2xl text-left transition ${!pacienteSel? 'bg-slate-50 opacity-50':'bg-white hover:border-[#1e315f]'}`}><div className="text-xs text-slate-400">{hora}</div><div className="text-sm font-bold text-slate-300">Libre</div><div className="text-[11px] text-slate-400 mt-1">{pacienteSel? `+ Asignar a ${pacienteSel.apellido}`:'Selecciona paciente arriba'}</div></button>
          }
        })}
      </div>
      {turnosFueraHorario.length>0 && <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl"><div className="text-xs font-bold text-amber-800">⚠️ Turnos fuera del horario configurado ({turnosFueraHorario.length})</div><div className="flex flex-wrap gap-2 mt-2">{turnosFueraHorario.map(t=><div key={t.id} className="text-xs bg-white border px-2 py-1 rounded-lg">{String(t.hora).slice(0,5)} - {getInfoTurno(t).nombre}</div>)}</div></div>}
    </div>
  )
}