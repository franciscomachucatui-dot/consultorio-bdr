import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import FichaOdontologica from './FichaOdontologica'
import FichaImprimible from './FichaImprimible'

export default function FichaPacientePro({ paciente, onVolver, onUpdatePaciente, perfil }) {
  if(!paciente) return <div className="p-10 text-center text-slate-400">Cargando paciente...</div>

  const [tab, setTab] = useState('historia')
  const [pacienteActual, setPacienteActual] = useState(paciente)
  const [historias, setHistorias] = useState([])
  const [turnos, setTurnos] = useState([])
  const [cuenta, setCuenta] = useState([])
  const [archivos, setArchivos] = useState([])
  const [toast, setToast] = useState(null)
  const [editando, setEditando] = useState(false)
  const [formDatos, setFormDatos] = useState(paciente)
  const [antecedentes, setAntecedentes] = useState(paciente.antecedentes || {})
  const [nuevaEvo, setNuevaEvo] = useState({ motivo:'', diagnostico:'', tratamiento:'', fecha: new Date().toISOString().slice(0,10) })
  const [nuevoTurno, setNuevoTurno] = useState({ fecha:'', hora:'', motivo:'', estado:'pendiente' })
  const [nuevoMov, setNuevoMov] = useState({ fecha: new Date().toISOString().slice(0,10), concepto:'', monto:'', tipo:'deuda', forma_pago:'efectivo' })

  const role = perfil?.role || 'admin'
  const esAdmin = role === 'admin'
  const puedeEditar = esAdmin || role === 'doctor'
  const puedeCobrar = esAdmin || role === 'secretaria' || esAdmin
  const puedeBorrar = esAdmin
  const CHECKS = ['Problemas cardiacos','Diabetes','Hepatitis','Drogas?','Presion anormal','Alergias','Asma','Anemia','Epilepsia','Embarazo','Medicacion','Anticoagulantes?','Fuma?']

  useEffect(()=>{ if(!paciente) return; setPacienteActual(paciente); setFormDatos(paciente); setAntecedentes(paciente.antecedentes||{}); cargarTodo() },[paciente?.id])
  useEffect(()=>{ if(toast){ const t=setTimeout(()=>setToast(null),3000); return ()=>clearTimeout(t)} },[toast])

  const cargarTodo = async () => {
    const { data: h } = await supabase.from('historia_clinica').select('*').eq('paciente_id', paciente.id).order('created_at', {ascending:false})
    if(h) setHistorias(h)
    const { data: t } = await supabase.from('turnos').select('*').eq('paciente_id', paciente.id).order('fecha', {ascending:true})
    if(t) setTurnos(t)
    const { data: c } = await supabase.from('cuenta_corriente').select('*').eq('paciente_id', paciente.id).order('fecha', {ascending:true}).order('created_at', {ascending:true})
    if(c) setCuenta(c)
    const { data: a } = await supabase.from('archivos').select('*').eq('paciente_id', paciente.id).order('created_at', {ascending:false})
    if(a) setArchivos(a)
    const { data: p } = await supabase.from('pacientes').select('*').eq('id', paciente.id).single()
    if(p){ setPacienteActual(p); setFormDatos(p); setAntecedentes(p.antecedentes||{}) }
  }

  const showToast = (m) => setToast(m)
  const guardarOdontograma = async (nuevo) => {
    if(!puedeEditar) return showToast('🔒 Solo Doctor/Admin')
    const { data } = await supabase.from('pacientes').update({ odontograma: nuevo }).eq('id', paciente.id).select().single()
    if(data){ setPacienteActual(data); onUpdatePaciente(data); showToast('Odontograma guardado ✅') }
  }
  const guardarAntecedentes = async () => {
    if(!puedeEditar) return showToast('🔒 Solo Doctor/Admin')
    const { data, error } = await supabase.from('pacientes').update({ antecedentes }).eq('id', paciente.id).select().single()
    if(!error){ setPacienteActual(data); onUpdatePaciente(data); showToast('Antecedentes fijos guardados ✅') }
  }
  const guardarEvolucion = async (e) => {
    e.preventDefault()
    const { data, error } = await supabase.from('historia_clinica').insert([{ paciente_id: paciente.id, motivo: nuevaEvo.motivo, diagnostico: nuevaEvo.diagnostico, tratamiento: nuevaEvo.tratamiento, fecha: nuevaEvo.fecha }]).select().single()
    if(!error){ setHistorias([data, ...historias]); setNuevaEvo({ motivo:'', diagnostico:'', tratamiento:'', fecha: new Date().toISOString().slice(0,10) }); showToast('Evolución agregada ✅') }
  }
  const borrarEvolucion = async (id) => { await supabase.from('historia_clinica').delete().eq('id', id); setHistorias(historias.filter(x=>x.id!==id)); showToast('Evolución borrada') }
  const guardarTurno = async (e) => {
    e.preventDefault()
    const { data } = await supabase.from('turnos').insert([{...nuevoTurno, paciente_id: paciente.id}]).select().single()
    if(data){ setTurnos([...turnos, data].sort((a,b)=>a.fecha.localeCompare(b.fecha))); setNuevoTurno({ fecha:'', hora:'', motivo:'', estado:'pendiente' }); showToast('Turno agendado 📅') }
  }
  const borrarTurno = async (id) => { await supabase.from('turnos').delete().eq('id', id); setTurnos(turnos.filter(t=>t.id!==id)) }
  
  const guardarMov = async (e) => {
    e.preventDefault()
    if(!puedeCobrar) return showToast('🔒 Solo Admin/Secretaria')
    const montoNum = parseFloat(nuevoMov.monto)
    const montoFinal = nuevoMov.tipo==='deuda' ? -Math.abs(montoNum) : Math.abs(montoNum)
    const { data, error } = await supabase.from('cuenta_corriente').insert([{ paciente_id: paciente.id, concepto: nuevoMov.concepto, monto: montoFinal, tipo: nuevoMov.tipo, forma_pago: nuevoMov.forma_pago, fecha: nuevoMov.fecha }]).select().single()
    if(!error){
      setCuenta([...cuenta, data].sort((a,b)=> (a.fecha||'').localeCompare(b.fecha||'')));
      if(nuevoMov.tipo==='pago'){
        try{
          await supabase.from('caja_movimientos').insert([{ fecha: nuevoMov.fecha, tipo: 'ingreso', concepto: `${nuevoMov.concepto} - ${pacienteActual.apellido} ${pacienteActual.nombres}`, monto: Math.abs(montoNum), paciente_id: paciente.id, metodo_pago: nuevoMov.forma_pago }])
        }catch(err){ console.log('Caja sync error', err) }
      }
      setNuevoMov({ fecha: new Date().toISOString().slice(0,10), concepto:'', monto:'', tipo:'deuda', forma_pago:'efectivo' });
      showToast(nuevoMov.tipo==='pago' ? '✅ Pago guardado y registrado en Caja 💰' : '✅ Movimiento guardado 💰')
    }
  }
  const borrarMov = async (id) => {
    const mov = cuenta.find(c=>c.id===id)
    await supabase.from('cuenta_corriente').delete().eq('id', id);
    setCuenta(cuenta.filter(c=>c.id!==id));
    if(mov && parseFloat(mov.monto)>0){
      try{
        await supabase.from('caja_movimientos').delete().eq('paciente_id', paciente.id).eq('fecha', mov.fecha).eq('monto', Math.abs(parseFloat(mov.monto))).eq('tipo','ingreso')
      }catch{}
    }
    showToast('Borrado')
  }
  const subirArchivo = async (e) => {
    const file = e.target.files[0]; if(!file) return
    showToast('Subiendo...')
    const path = `${paciente.id}/${Date.now()}_${file.name}`
    const { error: upErr } = await supabase.storage.from('archivos-pacientes').upload(path, file)
    if(upErr) return showToast(upErr.message)
    const { data: urlData } = supabase.storage.from('archivos-pacientes').getPublicUrl(path)
    const { data, error } = await supabase.from('archivos').insert([{ paciente_id: paciente.id, nombre: file.name, url: urlData.publicUrl }]).select().single()
    if(!error){ setArchivos([data, ...archivos]); showToast('Archivo subido ✅') }
  }
  const borrarArchivo = async (id) => { if(!confirm('¿Borrar archivo?')) return; await supabase.from('archivos').delete().eq('id', id); setArchivos(archivos.filter(a=>a.id!==id)); showToast('Archivo borrado') }
  
  const guardarDatos = async () => {
    const { data, error } = await supabase.from('pacientes').update({
      apellido: formDatos.apellido,
      nombres: formDatos.nombres,
      dni: formDatos.dni,
      fecha_nacimiento: formDatos.fecha_nacimiento || null,
      direccion: formDatos.direccion,
      localidad: formDatos.localidad,
      provincia: formDatos.provincia,
      telefono: formDatos.telefono,
      telefono2: formDatos.telefono2,
      email: formDatos.email,
      obra_social: formDatos.obra_social,
      obra_social_plan: formDatos.obra_social_plan,
      afiliado_numero: formDatos.afiliado_numero,
      observaciones: formDatos.observaciones
    }).eq('id', paciente.id).select().single()
    if(!error){ setPacienteActual(data); onUpdatePaciente(data); setEditando(false); showToast('Datos actualizados ✅') }
  }

  const totalDebe = cuenta.filter(c=>parseFloat(c.monto)<0).reduce((a,c)=>a+Math.abs(parseFloat(c.monto)),0)
  const totalHaber = cuenta.filter(c=>parseFloat(c.monto)>0).reduce((a,c)=>a+parseFloat(c.monto),0)
  const saldo = cuenta.reduce((acc,cur)=> acc + parseFloat(cur.monto||0),0)
  const MEMBRETE = { nombre: "Consultorio Odontológico BdR", direccion: "Corrientes, Argentina", telefono: "Consultorio", logo: "/logo-bdr.png" }

  const imprimirCuenta = () => {
    window.print()
  }

  const imprimirFichaCompleta = () => {
    const el = document.getElementById('print-ficha-oculta')
    if(!el){
      window.print()
      return
    }
    const w = window.open('', '_blank')
    const htmlContent = el.innerHTML
    w.document.write('<html><head><title>Ficha ' + pacienteActual.apellido + '</title><style>@page{size:A4;margin:5mm} body{margin:0; padding:0} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' + htmlContent + '</body></html>')
    w.document.close()
    w.focus()
    setTimeout(()=>{ w.print() }, 500)
  }

  const enviarWhatsapp = () => {
    const tel = String(pacienteActual.telefono||'').replace(/\D/g,'')
    if(!tel) return showToast('Paciente sin teléfono')
    let detalle = '*' + MEMBRETE.nombre + ' - ESTADO DE CUENTA*%0A*Paciente:* ' + pacienteActual.apellido + ' ' + pacienteActual.nombres + '%0A%0A'
    cuenta.slice(-8).forEach(c=>{
      const m = parseFloat(c.monto)
      const txt2 = m < 0 ? 'Debe $' + Math.abs(m) : 'Haber $' + m + ' (' + (c.forma_pago||'') + ')'
      detalle += (c.fecha||'') + ' - ' + c.concepto + ' - ' + txt2 + '%0A'
    })
    detalle += '%0A*SALDO: $' + saldo + ' ' + (saldo<0?'(DEBE)':'(A FAVOR)') + '*'
    window.open('https://wa.me/54' + tel + '?text=' + detalle, '_blank')
  }

  let acumulado = 0
  const cuentaConSaldo = cuenta.map(c=>{ acumulado+=parseFloat(c.monto); return {...c, saldoAcum: acumulado} })

  return (
    <div className="space-y-4 pb-20">
      {toast && <div className="fixed top-4 right-4 z-[999]"><div className="bg-[#1e315f] text-white px-5 py-3 rounded-2xl shadow-2xl font-bold text-sm">{toast}</div></div>}
      <button onClick={onVolver} className="text-sm bg-white border px-4 py-2 rounded-xl">← Volver a Pacientes</button>
      <div className="bg-white p-4 rounded-2xl border flex justify-between">
        <div>
          <h1 className="text-xl font-black text-[#1e315f]">{pacienteActual.apellido} {pacienteActual.nombres} <span className="text-xs font-normal text-slate-500">DNI {pacienteActual.dni}</span></h1>
          <p className="text-xs text-slate-500">{pacienteActual.telefono} • {pacienteActual.direccion} • {pacienteActual.obra_social} {pacienteActual.obra_social_plan}</p>
          {saldo < 0 && <span className="mt-1 inline-block bg-red-100 text-red-600 px-2 py-1 rounded-full text-[11px] font-bold">Debe ${Math.abs(saldo).toLocaleString()}</span>}
        </div>
        <div className="flex gap-2 h-fit"><button onClick={()=>setEditando(!editando)} className="text-xs bg-slate-100 px-3 py-2 rounded-xl font-bold">{editando?'Cancelar':'Editar datos'}</button></div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {['odontograma','historia','turnos','cuenta','archivos','datos'].map(t=>(
          <button key={t} onClick={()=>setTab(t)} className={`px-4 py-2 rounded-xl text-xs font-bold uppercase whitespace-nowrap ${tab===t?'bg-[#1e315f] text-white':'bg-white border text-slate-500'}`}>{t} {t==='cuenta' ? `($${saldo})` : ''}</button>
        ))}
      </div>

      {tab==='odontograma' && (
        <div className="space-y-2">
          <div className="flex justify-between items-center bg-white p-2 rounded-xl border"><span className="text-[11px] font-bold text-slate-500">ROJO=Existente AZUL=Requerido</span><button onClick={imprimirFichaCompleta} className="bg-black text-white px-4 py-2 rounded-xl text-xs font-bold">🖨️ Imprimir Odontograma Completo</button></div>
          <div className="bg-white rounded-2xl border p-2"><FichaOdontologica paciente={pacienteActual} odontograma={pacienteActual.odontograma} odontogramaGuardado={pacienteActual.odontograma} setOdontograma={guardarOdontograma} onGuardar={guardarOdontograma} readOnly={!puedeEditar} /></div>
        </div>
      )}

      {tab==='historia' && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-2xl border h-fit">
            <h3 className="font-black text-sm text-[#1e315f]">ANTECEDENTES - Quedan guardados fijos</h3>
            <div className="grid grid-cols-1 gap-1">
              {CHECKS.map(c=>{
                const key = c.toLowerCase().replace('?','').replace(' ','_')
                const val = antecedentes[key]
                return (
                  <div key={c} className="flex justify-between items-center border-b py-2 text-[12px]">
                    <span>{c}</span>
                    <div className="flex gap-1">
                      <button type="button" onClick={()=>setAntecedentes({...antecedentes, [key]:'SI'})} className={`px-3 py-1 border rounded-lg font-bold ${val==='SI'?'bg-black text-white':'bg-white'}`}>SI</button>
                      <button type="button" onClick={()=>setAntecedentes({...antecedentes, [key]:'NO'})} className={`px-3 py-1 border rounded-lg font-bold ${val==='NO'?'bg-black text-white':'bg-white'}`}>NO</button>
                    </div>
                  </div>
                )
              })}
            </div>
            <button onClick={guardarAntecedentes} className="w-full mt-4 bg-black text-white p-3 rounded-xl text-sm font-bold">💾 Guardar antecedentes fijos</button>
          </div>
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border">
              <h3 className="font-bold text-sm mb-2">Nueva evolución</h3>
              <form onSubmit={guardarEvolucion} className="space-y-2">
                <input type="date" value={nuevaEvo.fecha} onChange={e=>setNuevaEvo({...nuevaEvo, fecha:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm"/>
                <input required value={nuevaEvo.motivo} onChange={e=>setNuevaEvo({...nuevaEvo, motivo:e.target.value})} placeholder="Motivo consulta" className="w-full border p-2.5 rounded-xl text-sm"/>
                <textarea required value={nuevaEvo.diagnostico} onChange={e=>setNuevaEvo({...nuevaEvo, diagnostico:e.target.value})} placeholder="Diagnóstico" className="w-full border p-2.5 rounded-xl text-sm"></textarea>
                <textarea value={nuevaEvo.tratamiento} onChange={e=>setNuevaEvo({...nuevaEvo, tratamiento:e.target.value})} placeholder="Tratamiento realizado" className="w-full border p-2.5 rounded-xl text-sm"></textarea>
                <button className="w-full bg-[#1e315f] text-white p-3 rounded-xl text-sm font-bold">+ Agregar al historial</button>
              </form>
            </div>
            <div className="bg-white p-4 rounded-2xl border">
              <h3 className="font-bold text-sm">Historial ({historias.length})</h3>
              <div className="space-y-2 mt-2 max-h-[600px] overflow-y-auto">
                {historias.map(h=>(
                  <div key={h.id} className="border p-3 rounded-xl text-sm bg-slate-50 group">
                    <div className="flex justify-between"><b>{h.motivo} <span className="text-[11px] text-slate-400">{h.fecha?new Date(h.fecha).toLocaleDateString():new Date(h.created_at).toLocaleDateString()}</span></b><button onClick={()=>borrarEvolucion(h.id)} className="text-[10px] text-red-400 opacity-0 group-hover:opacity-100">Borrar</button></div>
                    <div className="text-xs mt-1"><b>Dx:</b> {h.diagnostico}</div>
                    <div className="text-xs"><b>Tto:</b> {h.tratamiento}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab==='turnos' && (
        <div className="bg-white p-4 rounded-2xl border">
          <form onSubmit={guardarTurno} className="flex flex-wrap gap-2 mb-4 bg-slate-50 p-3 rounded-xl">
            <input type="date" required value={nuevoTurno.fecha} onChange={e=>setNuevoTurno({...nuevoTurno, fecha:e.target.value})} className="border p-2 rounded-xl text-sm"/>
            <input type="time" required value={nuevoTurno.hora} onChange={e=>setNuevoTurno({...nuevoTurno, hora:e.target.value})} className="border p-2 rounded-xl text-sm"/>
            <input required placeholder="Motivo" value={nuevoTurno.motivo} onChange={e=>setNuevoTurno({...nuevoTurno, motivo:e.target.value})} className="border p-2 rounded-xl text-sm flex-1"/>
            <select value={nuevoTurno.estado} onChange={e=>setNuevoTurno({...nuevoTurno, estado:e.target.value})} className="border p-2 rounded-xl text-sm"><option>pendiente</option><option>confirmado</option><option>atendido</option><option>cancelado</option></select>
            <button className="bg-[#1e315f] text-white px-6 rounded-xl text-sm font-bold">+ Agendar</button>
          </form>
          <div className="space-y-2">{turnos.map(t=>(<div key={t.id} className="flex justify-between items-center border p-3 rounded-xl text-sm"><span><b>{t.fecha} {t.hora}</b> - {t.motivo}</span><button onClick={()=>borrarTurno(t.id)} className="text-[11px] text-red-400">Borrar</button></div>))}</div>
        </div>
      )}

      {tab==='cuenta' && (
        <div className="bg-white p-4 rounded-2xl border space-y-4">
          <div className="flex gap-2">
            <div className="flex-1 bg-red-50 border border-red-200 p-3 rounded-xl text-center"><div className="text-[11px] text-red-500 font-bold uppercase">Debe</div><div className="text-lg font-black text-red-600">${totalDebe.toLocaleString()}</div></div>
            <div className="flex-1 bg-green-50 border border-green-200 p-3 rounded-xl text-center"><div className="text-[11px] text-green-600 font-bold uppercase">Haber</div><div className="text-lg font-black text-green-600">${totalHaber.toLocaleString()}</div></div>
            <div className={`flex-1 p-3 rounded-xl text-center border ${saldo < 0 ? 'bg-slate-900 text-white' : 'bg-green-600 text-white'}`}><div className="text-[11px] font-bold uppercase opacity-80">Saldo</div><div className="text-lg font-black">${Math.abs(saldo).toLocaleString()} {saldo < 0 ? '(DEBE)' : ''}</div></div>
          </div>
          <form onSubmit={guardarMov} className="bg-slate-50 p-3 rounded-xl flex flex-wrap gap-2 items-end">
            <div className="w-[130px]"><label className="text-[10px] font-bold">Fecha</label><input type="date" required value={nuevoMov.fecha} onChange={e=>setNuevoMov({...nuevoMov, fecha:e.target.value})} className="w-full border p-2 rounded-xl text-sm"/></div>
            <div className="w-[110px]"><label className="text-[10px] font-bold">Tipo</label><select value={nuevoMov.tipo} onChange={e=>setNuevoMov({...nuevoMov, tipo:e.target.value})} className="w-full border p-2 rounded-xl text-sm font-bold"><option value="deuda">DEBE</option><option value="pago">HABER</option></select></div>
            <div className="flex-1 min-w-[150px]"><label className="text-[10px] font-bold">Concepto</label><input required placeholder="Ej: Pago" value={nuevoMov.concepto} onChange={e=>setNuevoMov({...nuevoMov, concepto:e.target.value})} className="w-full border p-2 rounded-xl text-sm"/></div>
            <div className="w-[110px]"><label className="text-[10px] font-bold">Monto</label><input required type="number" step="0.01" value={nuevoMov.monto} onChange={e=>setNuevoMov({...nuevoMov, monto:e.target.value})} className="w-full border p-2 rounded-xl text-sm font-bold"/></div>
            <button className="bg-[#1e315f] text-white px-6 py-2.5 rounded-xl text-sm font-bold h-[40px]">+ Agregar</button>
          </form>
          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-[12px]"><thead><tr className="bg-[#1e315f] text-white text-[11px] uppercase"><th className="p-2.5 text-left">Fecha</th><th className="p-2.5 text-left">Concepto</th><th className="p-2.5 text-right">Debe</th><th className="p-2.5 text-right">Haber</th><th className="p-2.5 text-right">Saldo</th><th className="p-2.5"></th></tr></thead>
              <tbody>{cuentaConSaldo.map(c=>(<tr key={c.id} className="border-b hover:bg-slate-50"><td className="p-2.5">{c.fecha?new Date(c.fecha).toLocaleDateString():''}</td><td className="p-2.5 font-medium">{c.concepto}</td><td className="p-2.5 text-right font-bold text-red-600">{parseFloat(c.monto)<0?`$${Math.abs(c.monto).toLocaleString()}`:''}</td><td className="p-2.5 text-right font-bold text-green-600">{parseFloat(c.monto)>0?`$${parseFloat(c.monto).toLocaleString()}`:''}</td><td className="p-2.5 text-right font-black">${c.saldoAcum.toLocaleString()}</td><td className="p-2.5 text-right">{puedeBorrar && <button onClick={()=>borrarMov(c.id)} className="text-[11px] text-red-400">x</button>}</td></tr>))}</tbody>
            </table>
          </div>
          <div className="flex gap-2"><button onClick={imprimirCuenta} className="flex-1 bg-black text-white p-3 rounded-xl text-xs font-bold">🖨️ Imprimir Cuenta</button><button onClick={enviarWhatsapp} className="flex-1 bg-[#25D366] text-white p-3 rounded-xl text-xs font-bold">📱 WhatsApp</button></div>
        </div>
      )}

      {tab==='archivos' && (
        <div className="bg-white p-4 rounded-2xl border">
          <div className="flex justify-between items-center mb-4"><h3 className="font-bold text-sm">Archivos - Rx, fotos</h3><label className="bg-[#1e315f] text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer">+ Subir<input type="file" onChange={subirArchivo} className="hidden"/></label></div>
          <div className="grid md:grid-cols-3 gap-3">{archivos.map(a=>(<div key={a.id} className="border rounded-xl p-2 flex justify-between items-center text-xs"><a href={a.url} target="_blank" className="truncate flex-1 font-bold text-[#1e315f]">{a.nombre}</a><button onClick={()=>borrarArchivo(a.id)} className="text-red-400 ml-2">x</button></div>))}{archivos.length===0 && <div className="col-span-3 text-center text-slate-400 py-10 text-sm">Sin archivos</div>}</div>
        </div>
      )}

      {tab==='datos' && (
        <div className="bg-white p-6 rounded-2xl border shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-black text-[#1e315f]">Datos del paciente</h3>
            <button onClick={()=>setEditando(!editando)} className="text-xs bg-slate-100 border px-4 py-2 rounded-xl font-bold hover:bg-slate-200">{editando?'Cancelar':'Editar'}</button>
          </div>
          
          {editando ? (
            <div className="space-y-5">
              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">DATOS PERSONALES</p>
                <div className="grid md:grid-cols-2 gap-3">
                  <div><label className="text-[11px] font-bold">Apellido *</label><input value={formDatos.apellido||''} onChange={e=>setFormDatos({...formDatos, apellido:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div><label className="text-[11px] font-bold">Nombres *</label><input value={formDatos.nombres||''} onChange={e=>setFormDatos({...formDatos, nombres:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div><label className="text-[11px] font-bold">DNI *</label><input value={formDatos.dni||''} onChange={e=>setFormDatos({...formDatos, dni:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div><label className="text-[11px] font-bold">Fecha Nacimiento</label><input type="date" value={formDatos.fecha_nacimiento||''} onChange={e=>setFormDatos({...formDatos, fecha_nacimiento:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">DOMICILIO</p>
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="md:col-span-2"><label className="text-[11px] font-bold">Dirección *</label><input value={formDatos.direccion||''} onChange={e=>setFormDatos({...formDatos, direccion:e.target.value})} placeholder="LAPRIDA 555" className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div><label className="text-[11px] font-bold">Localidad *</label><input value={formDatos.localidad||''} onChange={e=>setFormDatos({...formDatos, localidad:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div><label className="text-[11px] font-bold">Provincia</label><input value={formDatos.provincia||''} onChange={e=>setFormDatos({...formDatos, provincia:e.target.value})} placeholder="CORRIENTES" className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">CONTACTO</p>
                <div className="grid md:grid-cols-2 gap-3">
                  <div><label className="text-[11px] font-bold">Teléfono *</label><input value={formDatos.telefono||''} onChange={e=>setFormDatos({...formDatos, telefono:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div><label className="text-[11px] font-bold">Teléfono 2</label><input value={formDatos.telefono2||''} onChange={e=>setFormDatos({...formDatos, telefono2:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div className="md:col-span-2"><label className="text-[11px] font-bold">Email</label><input type="email" value={formDatos.email||''} onChange={e=>setFormDatos({...formDatos, email:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">COBERTURA</p>
                <div className="grid md:grid-cols-3 gap-3">
                  <div className="md:col-span-3"><label className="text-[11px] font-bold">Obra Social</label><input value={formDatos.obra_social||''} onChange={e=>setFormDatos({...formDatos, obra_social:e.target.value})} placeholder="PARTICULAR" className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div><label className="text-[11px] font-bold">Plan</label><input value={formDatos.obra_social_plan||''} onChange={e=>setFormDatos({...formDatos, obra_social_plan:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div><label className="text-[11px] font-bold">N° Afiliado</label><input value={formDatos.afiliado_numero||''} onChange={e=>setFormDatos({...formDatos, afiliado_numero:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1"/></div>
                  <div className="md:col-span-3"><label className="text-[11px] font-bold">Observaciones</label><textarea value={formDatos.observaciones||''} onChange={e=>setFormDatos({...formDatos, observaciones:e.target.value})} className="w-full border p-2.5 rounded-xl text-sm mt-1 h-20"></textarea></div>
                </div>
              </div>

              <button onClick={guardarDatos} className="w-full bg-[#1e315f] text-white p-3 rounded-xl text-sm font-bold">💾 Guardar cambios</button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">DATOS PERSONALES</p>
                <div className="grid md:grid-cols-2 gap-2 text-sm bg-slate-50 p-4 rounded-xl border">
                  <p><b>Apellido:</b> {pacienteActual.apellido}</p>
                  <p><b>Nombres:</b> {pacienteActual.nombres}</p>
                  <p><b>DNI:</b> {pacienteActual.dni}</p>
                  <p><b>F. Nacimiento:</b> {pacienteActual.fecha_nacimiento ? new Date(pacienteActual.fecha_nacimiento).toLocaleDateString() : '-'}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">DOMICILIO</p>
                <div className="grid md:grid-cols-2 gap-2 text-sm bg-slate-50 p-4 rounded-xl border">
                  <p className="md:col-span-2"><b>Dirección:</b> {pacienteActual.direccion || '-'}</p>
                  <p><b>Localidad:</b> {pacienteActual.localidad || '-'}</p>
                  <p><b>Provincia:</b> {pacienteActual.provincia || '-'}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">CONTACTO</p>
                <div className="grid md:grid-cols-2 gap-2 text-sm bg-slate-50 p-4 rounded-xl border">
                  <p><b>Tel:</b> {pacienteActual.telefono || '-'}</p>
                  <p><b>Tel 2:</b> {pacienteActual.telefono2 || '-'}</p>
                  <p className="md:col-span-2"><b>Email:</b> {pacienteActual.email || '-'}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black text-slate-400 tracking-widest mb-2">COBERTURA</p>
                <div className="grid md:grid-cols-2 gap-2 text-sm bg-slate-50 p-4 rounded-xl border">
                  <p><b>Obra Social:</b> {pacienteActual.obra_social || 'PARTICULAR'}</p>
                  <p><b>Plan:</b> {pacienteActual.obra_social_plan || '-'}</p>
                  <p><b>N° Afiliado:</b> {pacienteActual.afiliado_numero || '-'}</p>
                  <p className="md:col-span-2 pt-2 border-t mt-2"><b>Observaciones:</b><br/>{pacienteActual.observaciones || '-'}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      <div id="print-ficha-oculta" style={{ position:'absolute', left:'-9999px', top:0, width:'210mm' }}>
        <FichaImprimible paciente={pacienteActual} odontograma={pacienteActual.odontograma||{}} antecedentes={antecedentes} observaciones={pacienteActual.observaciones||''} prestaciones={historias.map(h=>({ fecha: h.fecha? String(h.fecha).split('-').reverse().join('/') : (h.created_at? new Date(h.created_at).toLocaleDateString() : ''), pieza: h.pieza||'', codigo: h.codigo||'', caras: h.caras||'', descripcion: ((h.motivo||'') + ' ' + (h.diagnostico||'') + ' ' + (h.tratamiento||'')).trim() }))} />
      </div>
    </div>
  )
}