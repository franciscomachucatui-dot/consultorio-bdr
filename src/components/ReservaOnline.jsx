import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

const DIAS = ['domingo','lunes','martes','miercoles','jueves','viernes','sabado']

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

export default function ReservaOnline(){
  const [fecha, setFecha] = useState(new Date().toLocaleDateString('en-CA'))
  const [slots, setSlots] = useState([])
  const [horaSel, setHoraSel] = useState('')
  const [config, setConfig] = useState(null)
  const [turnos, setTurnos] = useState([])
  const [form, setForm] = useState({ nombre:'', telefono:'', dni:'', obra_social:'' })
  const [enviando, setEnviando] = useState(false)
  const [exito, setExito] = useState(null)

  useEffect(()=>{ cargarTodo() },[])
  useEffect(()=>{ if(config) recalcular() },[fecha, config])

  const cargarTodo = async ()=>{
    // Lee de la MISMA tabla que usa Configuracion -> configuracion_horarios
    const { data: cfgData } = await supabase.from('configuracion_horarios').select('config').eq('id',1).single()
    const { data: tur } = await supabase.from('turnos').select('fecha,hora').neq('estado','cancelado').gte('fecha', new Date().toLocaleDateString('en-CA'))
    const cfg = cfgData?.config || {}
    setConfig(cfg)
    setTurnos(tur||[])
  }

  const recalcular = () => {
    const dia = new Date(fecha+'T12:00:00').getDay()
    const key = DIAS[dia]
    const bloques = config?.[key] || []
    const ocupados = turnos.filter(t=>t.fecha===fecha).map(t=>String(t.hora).slice(0,5))
    let lista = generarSlots(bloques).filter(h => !ocupados.includes(h))
    
    // Filtro horas pasadas de hoy
    const ahora = new Date()
    const esHoy = fecha===new Date().toLocaleDateString('en-CA')
    if(esHoy){
      lista = lista.filter(h=>{
        const [hh,mm]=h.split(':').map(Number)
        return (hh*60+mm) > (ahora.getHours()*60+ahora.getMinutes()+30) // +30 min margen
      })
    }
    setSlots(lista)
    setHoraSel('')
  }

  const reservar = async (e)=>{
    e.preventDefault()
    if(!horaSel) return alert('Elegí un horario')
    setEnviando(true)
    
    try{
      // 1. Validar que no se ocupó
      const { data: existe } = await supabase.from('turnos').select('id').eq('fecha', fecha).eq('hora', horaSel).neq('estado','cancelado').maybeSingle()
      if(existe){ setEnviando(false); return alert('Ese horario se acaba de ocupar, elegí otro') }

      // 2. Buscar o crear paciente
      let pacienteId = null
      const dniLimpio = form.dni.trim()
      
      if(dniLimpio){
        const { data: pacExistente } = await supabase.from('pacientes').select('id').eq('dni', dniLimpio).maybeSingle()
        if(pacExistente) pacienteId = pacExistente.id
      }

      if(!pacienteId){
        // Separar nombre y apellido
        const partes = form.nombre.trim().split(' ')
        const apellido = partes.length>1 ? partes[0] : form.nombre
        const nombres = partes.length>1 ? partes.slice(1).join(' ') : ''
        
        const nuevoPaciente = {
          apellido: apellido.toUpperCase(),
          nombres: (nombres || apellido).toUpperCase(),
          dni: dniLimpio,
          telefono: form.telefono,
          obra_social: form.obra_social ? form.obra_social.toUpperCase() : 'PARTICULAR',
          direccion: 'RESERVA ONLINE',
          localidad: 'CORRIENTES',
          fecha_nacimiento: '1990-01-01' // placeholder para no fallar required
        }
        const { data: pacNuevo, error: errPac } = await supabase.from('pacientes').insert([nuevoPaciente]).select().single()
        if(errPac) throw new Error('Error creando paciente: '+errPac.message)
        pacienteId = pacNuevo.id
      } else {
        // Actualizar telefono / obra social si cambió
        await supabase.from('pacientes').update({ telefono: form.telefono, obra_social: form.obra_social.toUpperCase() || 'PARTICULAR' }).eq('id', pacienteId)
      }

      // 3. Crear turno CON paciente_id + campos de respaldo
      const { error } = await supabase.from('turnos').insert([{
        fecha, 
        hora: horaSel+':00', 
        paciente_id: pacienteId,
        motivo: `Online - ${form.obra_social || 'PARTICULAR'}`,
        estado:'pendiente', 
        // campos extra para que no queden vacíos si la relacion falla
        nombre: form.nombre.toUpperCase(), 
        telefono: form.telefono, 
        dni: form.dni, 
        obra_social: form.obra_social.toUpperCase()||'PARTICULAR',
        origen:'online'
      }])
      
      if(error) throw error

      setExito({ fecha, hora: horaSel, nombre: form.nombre })
      
      const TU_NUMERO = '5493794277024'
      const msgAdmin = `🔔 NUEVO TURNO ONLINE\n📅 ${fecha.split('-').reverse().join('/')} ${horaSel}\n👤 ${form.nombre.toUpperCase()}\n📱 Tel: ${form.telefono}\n🪪 DNI: ${form.dni}\n🏥 OS: ${form.obra_social || 'PARTICULAR'}`
      window.open(`https://wa.me/${TU_NUMERO}?text=${encodeURIComponent(msgAdmin)}`, '_blank')

      setTimeout(()=>{
        const telLimpio = form.telefono.replace(/[^0-9]/g,'')
        const msgPaciente = `Hola ${form.nombre}! ✅ Tu turno con Dra. Rocio fue reservado con éxito para el ${fecha.split('-').reverse().join('/')} a las ${horaSel}.\n\n📍 Te esperamos en Corrientes. Si no podés venir avisanos al 3795157015`
        window.open(`https://wa.me/54${telLimpio}?text=${encodeURIComponent(msgPaciente)}`, '_blank')
      }, 800)

    } catch(err){
      alert(err.message)
    } finally {
      setEnviando(false)
    }
  }

  if(exito) return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full text-center">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">✅</div>
        <h2 className="text-2xl font-bold mb-2">¡Turno Confirmado!</h2>
        <div className="bg-slate-50 rounded-2xl p-4 my-4 text-sm"><div className="font-bold text-lg">{exito.fecha.split('-').reverse().join('/')} - {exito.hora}</div><div>{exito.nombre.toUpperCase()}</div></div>
        <button onClick={()=>{setExito(null); setForm({nombre:'',telefono:'',dni:'',obra_social:''}); setFecha(new Date().toLocaleDateString('en-CA'))}} className="w-full bg-[#1e315f] text-white p-3 rounded-xl font-bold">Reservar otro turno</button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4">
      <div className="max-w-lg mx-auto">
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden">
          <div className="bg-[#1e315f] text-white p-6 text-center">
            <h1 className="text-xl font-bold">🦷 BdR Consultorio</h1>
            <p className="text-sm opacity-80 mt-1">Reserva tu turno online - Corrientes</p>
          </div>
          <form onSubmit={reservar} className="p-6 space-y-4">
            <div><label className="text-xs font-bold">1. Elegí el día</label><input type="date" value={fecha} min={new Date().toLocaleDateString('en-CA')} onChange={e=>setFecha(e.target.value)} className="w-full border-2 p-3 rounded-xl mt-1 font-bold"/></div>
            <div><label className="text-xs font-bold">2. Elegí el horario disponible</label>
              {!config ? <div className="p-3 text-sm">Cargando horarios...</div> : slots.length===0 ? <div className="bg-red-50 border border-red-200 p-3 rounded-xl text-sm mt-1">No hay horarios para este día. Probá otro día.</div> :
              <div className="grid grid-cols-3 gap-2 mt-2">{slots.map(h=><button key={h} type="button" onClick={()=>setHoraSel(h)} className={`p-3 rounded-xl border-2 text-sm font-bold ${horaSel===h?'bg-[#1e315f] text-white border-[#1e315f]':'bg-white hover:border-[#1e315f]'}`}>{h}</button>)}</div>}
            </div>
            {horaSel && <>
              <div className="border-t pt-4 space-y-3">
                <label className="text-xs font-bold">3. Tus datos - Turno {horaSel}</label>
                <input required placeholder="Nombre y Apellido *" value={form.nombre} onChange={e=>setForm({...form, nombre:e.target.value})} className="w-full border p-3 rounded-xl"/>
                <input required placeholder="WhatsApp *" value={form.telefono} onChange={e=>setForm({...form, telefono:e.target.value})} className="w-full border p-3 rounded-xl"/>
                <input required placeholder="DNI *" value={form.dni} onChange={e=>setForm({...form, dni:e.target.value})} className="w-full border p-3 rounded-xl"/>
                <input placeholder="Obra Social (opcional)" value={form.obra_social} onChange={e=>setForm({...form, obra_social:e.target.value})} className="w-full border p-3 rounded-xl"/>
              </div>
              <button disabled={enviando} className="w-full bg-green-600 hover:bg-green-700 text-white p-4 rounded-xl font-bold text-lg disabled:opacity-50">{enviando?'Reservando...':'✅ Confirmar turno ' + horaSel}</button>
            </>}
          </form>
        </div>
      </div>
    </div>
  )
}