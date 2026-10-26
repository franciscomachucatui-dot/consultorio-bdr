export default function DashboardHome({ turnos, pacientes, setTab, setFechaAgenda }) {
  const hoy = new Date()
  const hoyStr = hoy.toLocaleDateString('en-CA')
  
  // Calcular lunes de esta semana
  const lunes = new Date(hoy)
  const dia = lunes.getDay()
  const diff = dia === 0 ? -6 : 1 - dia // si domingo, retrocede 6
  lunes.setDate(hoy.getDate() + diff)
  const lunesStr = lunes.toLocaleDateString('en-CA')
  const domingo = new Date(lunes)
  domingo.setDate(lunes.getDate() + 6)
  const domingoStr = domingo.toLocaleDateString('en-CA')

  const enSemana = (fecha) => fecha >= lunesStr && fecha <= domingoStr

  // Métricas
  const turnosOnline = turnos.filter(t => !t.paciente_id).length
  const turnosPresenciales = turnos.filter(t => !!t.paciente_id).length
  
  const turnosSemana = turnos.filter(t => enSemana(t.fecha))
  const totalSemana = turnosSemana.length
  const atendidosSemana = turnosSemana.filter(t => ['atendido','completado','realizado','finalizado'].includes(t.estado)).length
  const canceladosSemana = turnosSemana.filter(t => t.estado === 'cancelado').length
  const reprogramadosSemana = turnosSemana.filter(t => t.estado === 'reprogramado').length

  const turnosHoy = turnos.filter(t => t.fecha === hoyStr && t.estado !== 'cancelado').slice(0,5)

  const Card = ({ label, value, sub, icon, dark }) => (
    <div className={`${dark ? 'bg-[#1e315f] text-white' : 'bg-white'} p-5 rounded-[20px] shadow-sm border flex justify-between items-start`}>
      <div>
        <p className={`text-[10px] tracking-widest font-black ${dark ? 'text-slate-300' : 'text-slate-400'}`}>{label}</p>
        <p className={`text-3xl font-black mt-1 ${dark ? 'text-white' : 'text-[#1e315f]'}`}>{value}</p>
        {sub && <p className={`text-[11px] font-bold mt-2 ${dark ? 'text-[#c9a87a]' : 'text-slate-500'}`}>{sub}</p>}
      </div>
      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${dark ? 'bg-white/10' : 'bg-slate-100'}`}>{icon}</div>
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <h2 className="font-black text-[#1e315f] text-lg">Semana del {lunesStr.split('-').reverse().slice(0,2).join('/')} al {domingoStr.split('-').reverse().slice(0,2).join('/')}</h2>
        <button onClick={()=>setTab('agenda')} className="text-xs font-bold bg-white border px-4 py-2 rounded-xl">Ver agenda →</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <Card label="TURNOS ONLINE" value={turnosOnline} sub="Reserva web" icon="🌐" />
        <Card label="TURNOS PRESENCIALES" value={turnosPresenciales} sub="Carga manual" icon="🏥" />
        <Card label="TOTAL SEMANA" value={totalSemana} sub={`${lunesStr} a ${domingoStr}`} icon="📅" dark />
        <Card label="ATENDIDOS SEMANA" value={atendidosSemana} sub={`${totalSemana>0 ? Math.round(atendidosSemana*100/totalSemana) : 0}% del total`} icon="✅" />
        <Card label="CANCELADOS" value={canceladosSemana} sub="Esta semana" icon="❌" />
        <Card label="REPROGRAMADOS" value={reprogramadosSemana} sub="Esta semana" icon="🔄" />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-[20px] shadow-sm border p-6">
          <div className="flex justify-between items-center mb-5">
            <h3 className="font-black text-[#1e315f]">Hoy - {hoyStr.split('-').reverse().join('/')}</h3>
            <button onClick={()=>{setFechaAgenda(hoyStr); setTab('agenda')}} className="text-xs font-black text-[#1e315f] bg-slate-100 px-4 py-2 rounded-xl">Ir a hoy</button>
          </div>
          <div className="space-y-3">
            {turnosHoy.length===0? <div className="text-sm text-slate-400 p-8 border-2 border-dashed rounded-[16px] text-center bg-slate-50">Sin turnos hoy</div> :
              turnosHoy.map(t=>{
                const nombre = t.pacientes? `${t.pacientes.apellido} ${t.pacientes.nombres}` : (t.nombre || 'Online')
                const esOnline = !t.paciente_id
                return (
                  <div key={t.id} className="flex items-center gap-4 p-4 border rounded-[16px] hover:bg-slate-50">
                    <div className="bg-[#1e315f] text-white text-xs font-black px-3.5 py-2.5 rounded-xl">{String(t.hora).slice(0,5)}</div>
                    <div className="flex-1">
                      <div className="text-[13px] font-black text-[#1e315f] uppercase truncate">{nombre}</div>
                      <div className="text-[11px] text-slate-500 truncate">{t.motivo || 'Consulta'} • {t.estado || 'pendiente'}</div>
                    </div>
                    <span className={`text-[9px] px-2.5 py-1 rounded-full font-black ${esOnline? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{esOnline? 'ONLINE' : 'PRESENCIAL'}</span>
                  </div>
                )
              })}
          </div>
        </div>

        <div className="bg-white rounded-[20px] shadow-sm border p-6">
          <h3 className="font-black text-[#1e315f] mb-4">Resumen semanal</h3>
          <div className="space-y-3">
            <div className="flex justify-between text-sm"><span className="text-slate-500">Total turnos</span><b className="text-[#1e315f]">{totalSemana}</b></div>
            <div className="flex justify-between text-sm"><span className="text-slate-500">Online vs Presencial</span><b className="text-[#1e315f]">{turnosOnline} / {turnosPresenciales}</b></div>
            <div className="h-px bg-slate-100 my-2"></div>
            <div className="flex justify-between text-sm"><span className="text-slate-500">Atendidos</span><b className="text-emerald-600">{atendidosSemana}</b></div>
            <div className="flex justify-between text-sm"><span className="text-slate-500">Cancelados</span><b className="text-red-600">{canceladosSemana}</b></div>
            <div className="flex justify-between text-sm"><span className="text-slate-500">Reprogramados</span><b className="text-amber-600">{reprogramadosSemana}</b></div>
          </div>
          <div className="mt-6 bg-[#f6f7f9] p-4 rounded-xl">
            <p className="text-[11px] font-black text-slate-400">EFECTIVIDAD</p>
            <p className="text-2xl font-black text-[#1e315f] mt-1">{totalSemana>0 ? Math.round((atendidosSemana/totalSemana)*100) : 0}%</p>
            <p className="text-[11px] text-slate-500 mt-1">Turnos atendidos sobre total de la semana</p>
          </div>
        </div>
      </div>
    </div>
  )
}