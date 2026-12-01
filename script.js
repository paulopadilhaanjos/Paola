const STORAGE_KEY = "clara_agendamentos_v1";
const USERS_KEY = "clara_usuarios_v1";
const AVAIL_KEY = "clara_disponibilidade_v1";

let perfil = "psicologa";
let usuarioAtual = null;
let visualizacao = "dia";
let dataCalendario = new Date();
let horarioSelecionado = null;

const dias = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];

const horariosPadrao = ["08:00","09:00","10:00","11:00","13:00","14:00","15:00","16:00","17:00"];

function ler(chave, padrao) {
    try {
        return JSON.parse(localStorage.getItem(chave)) || padrao;
    } catch {
        return padrao;
    }
}

let consultas = ler(STORAGE_KEY, []);
let usuarios = ler(USERS_KEY, []);

let disponibilidade = ler(AVAIL_KEY, {
    1: {ativo:true,inicio:"09:00",fim:"17:00"},
    2: {ativo:true,inicio:"09:00",fim:"17:00"},
    3: {ativo:true,inicio:"09:00",fim:"17:00"},
    4: {ativo:true,inicio:"09:00",fim:"17:00"},
    5: {ativo:true,inicio:"09:00",fim:"17:00"}
});

function salvarDados() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(consultas));
    localStorage.setItem(USERS_KEY, JSON.stringify(usuarios));
    localStorage.setItem(AVAIL_KEY, JSON.stringify(disponibilidade));
}

function hojeISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function dataISO(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function fmt(data) {
    return new Date(data+"T12:00:00").toLocaleDateString("pt-BR");
}

function escapar(v) {
    return String(v ?? "").replace(/[&<>"']/g, c => ({
        "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    }[c]));
}

function selecionarPerfil(tipo, botao) {
    perfil = tipo;
    document.querySelectorAll(".login-tab").forEach(b => b.classList.remove("active"));
    botao.classList.add("active");
}

function entrar() {
    const nome = document.getElementById("loginNome").value.trim();
    const email = document.getElementById("loginEmail").value.trim().toLowerCase();

    if (!nome || !email || !email.includes("@")) {
        alert("Preencha nome e e-mail válido.");
        return;
    }

    if (perfil === "psicologa") {
        if (email !== "paola@clara.com") {
            alert("Use paola@clara.com para entrar como Paola.");
            return;
        }

        usuarioAtual = {nome:"Paola",email,tipo:"psicologa"};
    } else {
        let cliente = usuarios.find(u => u.email === email);

        if (cliente && cliente.nome !== nome) {
            alert("Este e-mail já está cadastrado com outro nome.");
            return;
        }

        if (!cliente) {
            cliente = {nome,email,tipo:"cliente"};
            usuarios.push(cliente);
        }

        usuarioAtual = cliente;
    }

    salvarDados();
    abrirAplicacao();
}

function abrirAplicacao() {
    document.getElementById("loginScreen").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");

    const admin = usuarioAtual.tipo === "psicologa";

    document.getElementById("adminMenu").classList.toggle("hidden",!admin);
    document.getElementById("clientMenu").classList.toggle("hidden",admin);
    document.getElementById("sidebarName").textContent = usuarioAtual.nome;
    document.getElementById("sidebarRole").textContent = admin ? "Psicóloga" : "Cliente";
    document.getElementById("avatar").textContent = usuarioAtual.nome[0].toUpperCase();
    document.getElementById("clientGreeting").textContent = usuarioAtual.nome.split(" ")[0];

    navegar(admin ? "inicio" : "clienteInicio");
}

function sair() {
    usuarioAtual = null;
    document.getElementById("app").classList.add("hidden");
    document.getElementById("loginScreen").classList.remove("hidden");
}

function navegar(pagina, botao) {
    document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));

    const alvo = document.getElementById(pagina);
    if (!alvo) return;

    alvo.classList.remove("hidden");

    document.querySelectorAll(".menu-item").forEach(b => b.classList.remove("active"));

    if (botao) {
        botao.classList.add("active");
    } else {
        const menu = usuarioAtual.tipo === "psicologa" ? "adminMenu" : "clientMenu";

        [...document.getElementById(menu).querySelectorAll(".menu-item")].forEach(b => {
            if (b.getAttribute("onclick")?.includes("'" + pagina + "'")) {
                b.classList.add("active");
            }
        });
    }

    if (pagina === "inicio") atualizarDashboard();
    if (pagina === "agenda") renderizarCalendario();
    if (pagina === "solicitacoes") renderizarSolicitacoes();
    if (pagina === "disponibilidade") renderizarDisponibilidade();
    if (pagina === "pacientes") renderizarPacientes();
    if (pagina === "clienteInicio") atualizarInicioCliente();
    if (pagina === "marcar") prepararAgendamento();
    if (pagina === "minhasConsultas") renderizarMinhasConsultas();
}

function atualizarDashboard() {
    const hoje = hojeISO();
    const hojeConsultas = consultas.filter(c => c.data === hoje && c.status !== "recusada");
    const pendentes = consultas.filter(c => c.status === "pendente");

    document.getElementById("todayTotal").textContent = hojeConsultas.length;
    document.getElementById("confirmedTotal").textContent = hojeConsultas.filter(c => c.status === "confirmada").length;
    document.getElementById("pendingTotal").textContent = pendentes.length;
    document.getElementById("pendingCount").textContent = pendentes.length;

    const proximas = hojeConsultas.filter(c => c.status === "confirmada").sort((a,b) => a.hora.localeCompare(b.hora));

    document.getElementById("homeAppointments").innerHTML = proximas.length
        ? proximas.map(c => `
            <div class="appointment-row">
                <span class="appointment-time">${escapar(c.hora)}</span>
                <div class="appointment-info">
                    <strong>${escapar(c.nome)}</strong>
                    <small>${escapar(c.modalidade)}</small>
                </div>
                <span class="pill">Confirmada</span>
            </div>
        `).join("")
        : "<p>Nenhum atendimento confirmado para hoje.</p>";
}

function mudarVisualizacao(tipo, botao) {
    visualizacao = tipo;
    document.querySelectorAll(".view-btn").forEach(b => b.classList.remove("active"));
    if (botao) botao.classList.add("active");
    renderizarCalendario();
}

function mudarPeriodo(n) {
    if (visualizacao === "dia") dataCalendario.setDate(dataCalendario.getDate()+n);
    else if (visualizacao === "semana") dataCalendario.setDate(dataCalendario.getDate()+7*n);
    else dataCalendario.setMonth(dataCalendario.getMonth()+n);

    renderizarCalendario();
}

function irHoje() {
    dataCalendario = new Date();
    renderizarCalendario();
}

function consultasNaData(data) {
    return consultas.filter(c => c.data === data && c.status !== "recusada")
        .sort((a,b) => a.hora.localeCompare(b.hora));
}

function abrirDetalhes(id) {
    const c = consultas.find(x => x.id === id);
    if (!c) return;

    alert(`Cliente: ${c.nome}\nE-mail: ${c.email}\nData: ${fmt(c.data)}\nHorário: ${c.hora}\nModalidade: ${c.modalidade}\nStatus: ${c.status}`);
}

function renderizarCalendario() {
    const container = document.getElementById("calendarContent");
    const titulo = document.getElementById("calendarTitle");

    if (visualizacao === "dia") {
        const data = dataISO(dataCalendario);
        titulo.textContent = fmt(data);

        container.innerHTML = `
            <div class="calendar-day-title">${fmt(data)}</div>
            ${horariosPadrao.map(h => {
                const eventos = consultasNaData(data).filter(c => c.hora === h);

                return `
                    <div class="day-row">
                        <div class="day-hour">${h}</div>
                        <div class="day-slot">
                            ${eventos.map(c => `
                                <div class="calendar-event ${c.status}" onclick="abrirDetalhes('${c.id}')">
                                    <strong>${escapar(c.nome)}</strong><br>
                                    ${escapar(c.modalidade)} · ${escapar(c.status)}
                                </div>
                            `).join("")}
                        </div>
                    </div>
                `;
            }).join("")}
        `;
    } else if (visualizacao === "semana") {
        const inicio = new Date(dataCalendario);
        inicio.setDate(inicio.getDate()-((inicio.getDay()+6)%7));
        titulo.textContent = "Visualização semanal";

        container.innerHTML = `
            <div class="week-grid">
                ${Array.from({length:7},(_,i) => {
                    const d = new Date(inicio);
                    d.setDate(d.getDate()+i);
                    const data = dataISO(d);

                    return `
                        <div class="week-column">
                            <h4>${dias[d.getDay()].slice(0,3)} ${d.getDate()}</h4>
                            ${consultasNaData(data).map(c => `
                                <div class="week-event" onclick="abrirDetalhes('${c.id}')">
                                    ${escapar(c.hora)}<br>${escapar(c.nome)}
                                </div>
                            `).join("")}
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    } else {
        const ano = dataCalendario.getFullYear();
        const mes = dataCalendario.getMonth();

        titulo.textContent = dataCalendario.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});

        const primeiro = new Date(ano,mes,1);
        const total = new Date(ano,mes+1,0).getDate();

        let html = `<div class="month-grid">
            ${["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d => `<div class="month-weekday">${d}</div>`).join("")}`;

        for (let i=0;i<(primeiro.getDay()+6)%7;i++) html += "<div></div>";

        for (let dia=1;dia<=total;dia++) {
            const data = dataISO(new Date(ano,mes,dia));
            const eventos = consultasNaData(data);

            html += `
                <div class="month-cell ${data===hojeISO()?"today":""}" onclick="selecionarDiaMes('${data}')">
                    <strong>${dia}</strong>
                    ${eventos.slice(0,2).map(c => `<div class="month-event">${escapar(c.hora)} ${escapar(c.nome)}</div>`).join("")}
                </div>
            `;
        }

        container.innerHTML = html + "</div>";
    }
}

function selecionarDiaMes(data) {
    dataCalendario = new Date(data+"T12:00:00");
    mudarVisualizacao("dia");
}

function aprovar(id) {
    const c = consultas.find(x => x.id === id);
    if (!c || c.status !== "pendente") return;

    if (consultas.some(x => x.id !== id && x.data === c.data && x.hora === c.hora && x.status === "confirmada")) {
        alert("Esse horário já foi confirmado para outra cliente.");
        return;
    }

    c.status = "confirmada";
    salvarDados();
    atualizarDashboard();
    renderizarSolicitacoes();
    renderizarCalendario();
    alert("Consulta aprovada! 💜");
}

function recusar(id) {
    const c = consultas.find(x => x.id === id);
    if (!c || c.status !== "pendente") return;

    if (!confirm("Deseja recusar esta solicitação?")) return;

    c.status = "recusada";
    salvarDados();
    renderizarSolicitacoes();
    atualizarDashboard();
}

function renderizarSolicitacoes() {
    const pendentes = consultas.filter(c => c.status === "pendente");

    document.getElementById("requestList").innerHTML = pendentes.length
        ? pendentes.map(c => `
            <div class="request-card">
                <h4>${escapar(c.nome)}</h4>
                <p>📅 ${fmt(c.data)} às ${escapar(c.hora)}</p>
                <p>✉ ${escapar(c.email)}</p>
                <p>🌿 ${escapar(c.modalidade)}</p>
                <div class="request-actions">
                    <button class="approve" onclick="aprovar('${c.id}')">Aprovar</button>
                    <button class="reject" onclick="recusar('${c.id}')">Recusar</button>
                </div>
            </div>
        `).join("")
        : "<p>Nenhuma solicitação pendente. 🌷</p>";
}

function renderizarDisponibilidade() {
    document.getElementById("availabilityDays").innerHTML = [1,2,3,4,5,6,0].map(d => {
        const c = disponibilidade[d] || {ativo:false,inicio:"09:00",fim:"17:00"};

        return `
            <div class="availability-day">
                <input type="checkbox" id="dia-${d}" ${c.ativo?"checked":""}>
                <strong>${dias[d]}</strong>
                <input type="time" id="inicio-${d}" value="${c.inicio}">
                <span>até</span>
                <input type="time" id="fim-${d}" value="${c.fim}">
            </div>
        `;
    }).join("");
}

function salvarDisponibilidade() {
    for (let d=0;d<=6;d++) {
        const inicio = document.getElementById("inicio-"+d).value;
        const fim = document.getElementById("fim-"+d).value;

        if (inicio >= fim) {
            alert("O horário final precisa ser posterior ao inicial.");
            return;
        }

        disponibilidade[d] = {
            ativo:document.getElementById("dia-"+d).checked,
            inicio,
            fim
        };
    }

    salvarDados();
    alert("Horários salvos com sucesso! 🌷");
}


function renderizarPacientes() {
    const busca = document.getElementById("patientSearch").value.toLowerCase();

    const pessoas = [...new Map(
        consultas.map(c => [c.email,{nome:c.nome,email:c.email}])
    ).values()].filter(p =>
        p.nome.toLowerCase().includes(busca) ||
        p.email.toLowerCase().includes(busca)
    );

    document.getElementById("patientList").innerHTML = pessoas.length
        ? pessoas.map(p => `
            <div class="appointment-row">
                <div class="avatar">${escapar(p.nome[0])}</div>
                <div class="appointment-info">
                    <strong>${escapar(p.nome)}</strong>
                    <small>${escapar(p.email)}</small>
                </div>
            </div>
        `).join("")
        : "Nenhuma paciente encontrada.";
}

function estaOcupado(data,hora) {
    return consultas.some(c =>
        c.data===data && c.hora===hora && c.status!=="recusada"
    );
}

function prepararAgendamento() {
    const input = document.getElementById("bookingDate");
    input.min = hojeISO();
    input.value = hojeISO();
    horarioSelecionado = null;
    atualizarHorarios();
}

function atualizarHorarios() {
    const data = document.getElementById("bookingDate").value;
    const container = document.getElementById("availableSlots");

    horarioSelecionado = null;

    if (!data || data < hojeISO()) {
        container.innerHTML = "<p>Escolha uma data futura.</p>";
        return;
    }

    const dia = new Date(data+"T12:00:00").getDay();
    const config = disponibilidade[dia];

    if (!config || !config.ativo) {
        container.innerHTML = "<p>Não há horários disponíveis neste dia.</p>";
        return;
    }

    const livres = horariosPadrao.filter(h =>
        h>=config.inicio && h<config.fim && !estaOcupado(data,h)
    );

    container.innerHTML = livres.length
        ? livres.map(h => `
            <button class="slot" onclick="selecionarHorario('${h}',this)">${h}</button>
        `).join("")
        : "<p>Todos os horários estão ocupados.</p>";
}

function selecionarHorario(h,botao) {
    horarioSelecionado = h;

    document.querySelectorAll(".slot").forEach(b => b.classList.remove("selected"));
    botao.classList.add("selected");
}

function solicitarConsulta() {
    if (!usuarioAtual || usuarioAtual.tipo !== "cliente") {
        alert("Entre como cliente.");
        return;
    }

    const data = document.getElementById("bookingDate").value;
    const modalidade = document.querySelector('input[name="modality"]:checked')?.value;

    if (!data || !horarioSelecionado || !modalidade) {
        alert("Selecione data, horário e modalidade.");
        return;
    }

    const dia = new Date(data+"T12:00:00").getDay();
    const config = disponibilidade[dia];

    if (
        data<hojeISO() ||
        estaOcupado(data,horarioSelecionado) ||
        !config ||
        !config.ativo ||
        horarioSelecionado<config.inicio ||
        horarioSelecionado>=config.fim
    ) {
        alert("Este horário não está mais disponível.");
        atualizarHorarios();
        return;
    }

    consultas.push({
        id:crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        nome:usuarioAtual.nome,
        email:usuarioAtual.email,
        data,
        hora:horarioSelecionado,
        modalidade,
        status:"pendente"
    });

    salvarDados();
    alert("Solicitação enviada! Aguarde a aprovação da Paola. 💜");
    navegar("minhasConsultas");
}

function minhas() {
    return consultas.filter(c => c.email===usuarioAtual.email);
}

function renderizarMinhasConsultas() {
    const lista = minhas().sort((a,b) => a.data.localeCompare(b.data));

    document.getElementById("myBookings").innerHTML = lista.length
        ? lista.map(c => `
            <div class="request-card">
                <h4>${fmt(c.data)} às ${escapar(c.hora)}</h4>
                <p>Psicóloga: Paola</p>
                <p>Modalidade: ${escapar(c.modalidade)}</p>
                <p>Status: <span class="pill ${c.status}">${escapar(c.status)}</span></p>
            </div>
        `).join("")
        : "Você ainda não possui consultas.";
}

function atualizarInicioCliente() {
    const lista = minhas().filter(c => c.status!=="recusada");

    document.getElementById("clientHomeAppointments").innerHTML = lista.length
        ? lista.map(c => `
            <div class="appointment-row">
                <div class="appointment-info">
                    <strong>${fmt(c.data)} · ${escapar(c.hora)}</strong>
                    <small>${escapar(c.modalidade)}</small>
                </div>
                <span class="pill ${c.status}">${escapar(c.status)}</span>
            </div>
        `).join("")
        : "Você ainda não possui consultas.";
}

function respostaIA(pergunta) {
    const p = pergunta.toLowerCase();

    const pendentes = consultas.filter(c => c.status==="pendente");
    const confirmadas = consultas.filter(c => c.status==="confirmada");

    if (p.includes("pendente") || p.includes("solicita")) {
        return `Você possui ${pendentes.length} solicitações aguardando aprovação.`;
    }

    if (p.includes("hoje") || p.includes("quantas")) {
        const hoje = consultas.filter(c => c.data===hojeISO() && c.status!=="recusada");

        return `Hoje você possui ${hoje.length} atendimentos cadastrados, sendo ${hoje.filter(c => c.status==="confirmada").length} confirmados.`;
    }

    if (p.includes("próxima") || p.includes("proxima")) {
        const prox = confirmadas
            .filter(c => c.data>=hojeISO())
            .sort((a,b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora))[0];

        return prox
            ? `Sua próxima paciente é ${prox.nome}, no dia ${fmt(prox.data)}, às ${prox.hora}.`
            : "Você não possui consultas confirmadas futuras.";
    }

    const paciente = consultas.find(c => p.includes(c.nome.toLowerCase()));

    if (paciente) {
        return `${paciente.nome} possui consulta em ${fmt(paciente.data)}, às ${paciente.hora}. Status: ${paciente.status}.`;
    }

    return "Posso consultar solicitações pendentes, horários, pacientes e próximos atendimentos. Como posso ajudar, Paola? 💜";
}

function adicionarMensagem(container,texto,tipo) {
    const div = document.createElement("div");
    div.className = "chat-bubble "+tipo;
    div.textContent = texto;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function enviarIA() {
    const input = document.getElementById("aiInput");
    const pergunta = input.value.trim();

    if (!pergunta) return;

    const chat = document.getElementById("fullChat");

    adicionarMensagem(chat,pergunta,"user");
    adicionarMensagem(chat,respostaIA(pergunta),"");

    input.value = "";
}

function perguntaRapida(pergunta) {
    navegar("assistente");
    document.getElementById("aiInput").value = pergunta;
    enviarIA();
}

// INICIALIZAÇÃO

document.getElementById("currentDate").textContent =
    new Date().toLocaleDateString("pt-BR",{
        weekday:"long",
        day:"numeric",
        month:"long"
    });

renderizarCalendario();

if (window.lucide) {
    lucide.createIcons();
}
