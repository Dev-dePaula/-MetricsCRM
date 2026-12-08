// Espera o documento HTML carregar completamente para rodar o script
document.addEventListener('DOMContentLoaded', () => {
    
    // ======================= SIMULAÇÃO DE API =======================
    // Em um projeto real, você usaria fetch() para chamar seu backend,
    // que por sua vez buscaria os dados das APIs do Facebook, Google, etc.
    function fetchMetricsFromAPI() {
        console.log("Buscando dados da API...");

        // Dados falsos (mock) para simular a resposta da API
        const mockAPIData = {
            totalLeads: 874,
            costPerLead: 15.78,
            roas: 5.3,
            conversionRate: "4.2%",
            recentLeads: [
                { name: "Ana Silva", source: "Facebook Ads", date: "02/09/2025", status: "Qualificado" },
                { name: "Bruno Costa", source: "Google Ads", date: "02/09/2025", status: "Novo" },
                { name: "Carla Dias", source: "Instagram", date: "01/09/2025", status: "Convertido" },
                { name: "Daniel Rocha", source: "Google Ads", date: "01/09/2025", status: "Novo" },
                { name: "Eduarda Lima", source: "Facebook Ads", date: "31/08/2025", status: "Novo" },
            ]
        };

        // Simula o atraso de uma chamada de rede (1 segundo)
        return new Promise(resolve => {
            setTimeout(() => {
                console.log("Dados recebidos!", mockAPIData);
                resolve(mockAPIData);
            }, 1000);
        });
    }

    // ======================= FUNÇÃO PARA ATUALIZAR O DASHBOARD =======================
    function updateDashboard(data) {
        // Atualiza os cards de métricas
        document.getElementById('total-leads').textContent = data.totalLeads;
        document.getElementById('cpl').textContent = `R$ ${data.costPerLead.toFixed(2)}`;
        document.getElementById('roas').textContent = `${data.roas}x`;
        document.getElementById('conversion-rate').textContent = data.conversionRate;

        // Popula a tabela de leads
        const tableBody = document.getElementById('leads-table-body');
        tableBody.innerHTML = ''; // Limpa a tabela antes de adicionar novos dados

        data.recentLeads.forEach(lead => {
            // Cria uma nova linha na tabela para cada lead
            const row = document.createElement('tr');
            
            const statusClass = lead.status.toLowerCase().replace(' ', ''); // "Qualificado" -> "qualificado"

            row.innerHTML = `
                <td>${lead.name}</td>
                <td>${lead.source}</td>
                <td>${lead.date}</td>
                <td><span class="status ${statusClass}">${lead.status}</span></td>
            `;
            tableBody.appendChild(row);
        });
    }

    // ======================= INICIALIZAÇÃO =======================
    async function initializeDashboard() {
        const metricsData = await fetchMetricsFromAPI();
        updateDashboard(metricsData);
    }

    initializeDashboard();

});