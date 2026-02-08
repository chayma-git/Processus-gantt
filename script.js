
        // Palette de couleurs
        const colorPalette = [
            '#4cc9f0', '#4361ee', '#3a0ca3', '#7209b7', 
            '#f72585', '#4ade80', '#fbbf24', '#f87171',
            '#60a5fa', '#8b5cf6', '#ec4899', '#10b981'
        ];

        let processCount = 1;
        const BLOCK_WIDTH = 40; // pixels par unité de temps

        function addProcess() {
            processCount++;
            const tbody = document.querySelector("#p-table");
            tbody.insertAdjacentHTML('beforeend', `
                <tr>
                    <td><span class="pid-cell">P${processCount}</span></td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="arr" value="${Math.min(processCount * 2, 10)}" min="0" step="1">
                        </div>
                    </td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="b1" value="${3 + processCount % 4}" min="1" step="1">
                        </div>
                    </td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="io" value="${1 + processCount % 3}" min="0" step="1">
                        </div>
                    </td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="b2" value="${2 + processCount % 2}" min="0" step="1">
                        </div>
                    </td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="pr" value="${1 + processCount % 3}" min="1" max="10" step="1">
                        </div>
                    </td>
                    <td>
                        <button class="delete-btn" onclick="this.parentElement.parentElement.remove(); updateStats()">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `);
            updateStats();
        }

        function resetProcesses() {
            const tbody = document.querySelector("#p-table");
            tbody.innerHTML = `
                <tr>
                    <td><span class="pid-cell">P1</span></td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="arr" value="0" min="0" step="1">
                        </div>
                    </td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="b1" value="5" min="1" step="1">
                        </div>
                    </td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="io" value="3" min="0" step="1">
                        </div>
                    </td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="b2" value="2" min="0" step="1">
                        </div>
                    </td>
                    <td>
                        <div class="input-cell">
                            <input type="number" class="pr" value="1" min="1" max="10" step="1">
                        </div>
                    </td>
                    <td>
                        <button class="delete-btn" onclick="this.parentElement.parentElement.remove(); updateStats()">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
            processCount = 1;
            updateStats();
        }

        function updateStats() {
            const rows = document.querySelectorAll("#p-table tr");
            document.getElementById('active-procs').textContent = rows.length;
        }

        function runSim() {
            const typeOrd = document.getElementById('type-ord').value;
            const algo = document.getElementById('algo').value;
            const q = parseInt(document.getElementById('quantum').value) || 2;
            const nbCores = parseInt(document.getElementById('cores').value) || 1;
            const maxTime = parseInt(document.getElementById('max-time').value) || 30;
            const rows = document.querySelectorAll("#p-table tr");

            // Collecter les données des processus
            let procs = Array.from(rows).map((r, i) => ({
                id: `P${i+1}`,
                arr: parseInt(r.querySelector('.arr').value) || 0,
                b1: parseInt(r.querySelector('.b1').value) || 0,
                io: parseInt(r.querySelector('.io').value) || 0,
                b2: parseInt(r.querySelector('.b2').value) || 0,
                prio: parseInt(r.querySelector('.pr').value) || 1,
                rem: parseInt(r.querySelector('.b1').value) || 0,
                phase: 'B1',
                ioWake: -1,
                color: colorPalette[i % colorPalette.length],
                startArr: parseInt(r.querySelector('.arr').value) || 0,
                fin: 0,
                waitingTime: 0,
                responseTime: -1,
                executedTime: 0,
                isCompleted: false
            }));

            // Variables de simulation
            let time = 0;
            let completed = 0;
            let coreTracks = Array.from({length: nbCores}, () => []);
            let coreBusyUntil = new Array(nbCores).fill(0);
            let activeProcs = new Array(nbCores).fill(null);
            let ioEvents = [];
            let readyQueue = [];

            // Boucle principale de simulation
            while (completed < procs.length && time <= maxTime) {
                // Vérifier les E/S terminées
                procs.forEach(p => {
                    if (p.phase === 'IO' && time === p.ioWake) {
                        p.phase = 'B2';
                        p.rem = p.b2;
                        p.arr = time;
                    }
                });

                // Ajouter les processus arrivants à la file d'attente
                procs.forEach(p => {
                    if (p.arr === time && p.rem > 0 && p.phase !== 'IO' && 
                        !readyQueue.includes(p) && !activeProcs.includes(p) && !p.isCompleted) {
                        readyQueue.push(p);
                        if (p.responseTime === -1) {
                            p.responseTime = time - p.startArr;
                        }
                    }
                });

                // Mettre à jour les temps d'attente
                readyQueue.forEach(p => {
                    p.waitingTime++;
                });

                // Ordonnancer les processus sur les cœurs
                for (let c = 0; c < nbCores; c++) {
                    if (coreBusyUntil[c] <= time) {
                        // Ajouter du temps inactif si nécessaire
                        if (coreBusyUntil[c] < time) {
                            const idleDuration = time - coreBusyUntil[c];
                            if (idleDuration > 0) {
                                coreTracks[c].push({
                                    type: 'IDLE',
                                    start: coreBusyUntil[c],
                                    dur: idleDuration,
                                    color: '#e9ecef'
                                });
                            }
                        }
                        
                        activeProcs[c] = null;
                        
                        // Ordonnancer un nouveau processus si disponible
                        if (readyQueue.length > 0) {
                            let sortedQueue = [...readyQueue];
                            
                            // Trier selon l'algorithme
                            if (algo === "SJF") {
                                sortedQueue.sort((a, b) => a.rem - b.rem);
                            } else if (algo === "PRIO") {
                                sortedQueue.sort((a, b) => a.prio - b.prio);
                            } else if (algo === "RR") {
                                sortedQueue.sort((a, b) => a.arr - b.arr);
                            } else { // FIFO
                                sortedQueue.sort((a, b) => a.arr - b.arr);
                            }

                            let p = sortedQueue.shift();
                            readyQueue = readyQueue.filter(proc => proc !== p);
                            activeProcs[c] = p;
                            
                            // Calculer le temps d'exécution
                            let execTime = (typeOrd === "preem" && algo === "RR") ? Math.min(q, p.rem) : p.rem;
                            
                            // Enregistrer l'exécution
                            coreTracks[c].push({
                                id: p.id,
                                type: p.phase,
                                start: time,
                                dur: execTime,
                                color: p.color
                            });

                            p.rem -= execTime;
                            p.executedTime += execTime;
                            coreBusyUntil[c] = time + execTime;

                            // Mettre à jour l'état du processus
                            if (p.rem === 0) {
                                if (p.phase === 'B1' && p.io > 0) {
                                    // Planifier les E/S
                                    ioEvents.push({
                                        id: p.id,
                                        start: coreBusyUntil[c],
                                        dur: p.io,
                                        color: p.color
                                    });
                                    p.phase = 'IO';
                                    p.ioWake = coreBusyUntil[c] + p.io;
                                } else {
                                    p.phase = 'FIN';
                                    p.fin = coreBusyUntil[c];
                                    p.isCompleted = true;
                                    completed++;
                                }
                            } else {
                                // Pour les algorithmes préemptifs, remettre dans la file
                                p.arr = coreBusyUntil[c];
                                if (typeOrd === "preem") {
                                    readyQueue.push(p);
                                }
                            }
                        }
                    }
                }

                time++;
            }

            // Ajouter le temps inactif restant
            for (let c = 0; c < nbCores; c++) {
                if (coreBusyUntil[c] < time) {
                    const idleDuration = time - coreBusyUntil[c];
                    if (idleDuration > 0) {
                        coreTracks[c].push({
                            type: 'IDLE',
                            start: coreBusyUntil[c],
                            dur: idleDuration,
                            color: '#e9ecef'
                        });
                    }
                }
            }

            // Afficher les résultats
            renderGantt(coreTracks, ioEvents, time, procs);
            renderStats(procs, time);
        }

        function renderGantt(tracks, ios, totalTime, procs) {
            const out = document.getElementById('gantt-output');
            let html = '';
            
            const totalWidth = totalTime * BLOCK_WIDTH;
            
            // Échelle temporelle simplifiée (seulement tous les 5 unités)
            html += `<div class="time-scale" style="width: ${totalWidth}px;">`;
            
            for (let t = 0; t <= totalTime; t += 5) {
                const leftPosition = t * BLOCK_WIDTH;
                if (t <= totalTime) {
                    html += `<div class="time-marker" style="left: ${leftPosition}px;"></div>`;
                    html += `<div class="time-label" style="left: ${leftPosition}px;">${t}</div>`;
                }
            }
            // Ajouter le temps final
            if (totalTime % 5 !== 0) {
                html += `<div class="time-marker" style="left: ${totalWidth}px;"></div>`;
                html += `<div class="time-label" style="left: ${totalWidth}px;">${totalTime}</div>`;
            }
            
            html += '</div>';

            // Afficher les cœurs CPU
            tracks.forEach((tl, i) => {
                html += `<div class="core-row">
                    <div class="core-label">
                        <i class="fas fa-microchip"></i> CPU ${i+1}
                    </div>
                    <div class="core-track" style="width: ${totalWidth}px;">`;
                
                tl.forEach((block) => {
                    const left = block.start * BLOCK_WIDTH;
                    const width = block.dur * BLOCK_WIDTH;
                    
                    let blockClass = 'block';
                    let blockText = block.id || 'Idle';
                    let blockSub = block.type;
                    
                    if (block.type === 'IDLE') {
                        blockClass += ' idle';
                        blockText = 'Idle';
                        blockSub = '';
                    } else if (block.type === 'B1' || block.type === 'B2') {
                        blockClass += ' cpu';
                    }
                    
                    // Afficher les marqueurs de temps seulement pour les blocs significatifs
                    let timeMarkers = '';
                    if (block.type !== 'IDLE' && block.dur >= 2) {
                        timeMarkers = `
                            <div class="time-marker-small time-start">${block.start}</div>
                            <div class="time-marker-small time-end">${block.start + block.dur}</div>
                        `;
                    }
                    
                    html += `<div class="${blockClass}" 
                        style="left: ${left}px; width: ${width}px; background: ${block.color};"
                        title="${block.id || 'CPU'} ${block.type}: ${block.start} → ${block.start + block.dur}">
                        <div class="block-label">${blockText}</div>
                        ${blockSub ? `<div class="block-sub">${blockSub}</div>` : ''}
                        ${timeMarkers}
                    </div>`;
                });
                
                html += '</div></div>';
            });

            // Afficher la piste E/S si nécessaire
            if (ios.length > 0) {
                html += `<div class="core-row">
                    <div class="core-label">
                        <i class="fas fa-hdd"></i> E/S
                    </div>
                    <div class="core-track" style="width: ${totalWidth}px; border: 2px dashed var(--io-color); background: rgba(247, 37, 133, 0.05);">`;
                
                ios.forEach(io => {
                    const left = io.start * BLOCK_WIDTH;
                    const width = io.dur * BLOCK_WIDTH;
                    
                    html += `<div class="block io" 
                        style="left: ${left}px; width: ${width}px; background: ${io.color};"
                        title="${io.id} E/S: ${io.start} → ${io.start + io.dur}">
                        <div class="block-label">${io.id}</div>
                        <div class="block-sub">E/S</div>
                        <div class="time-marker-small time-start">${io.start}</div>
                        <div class="time-marker-small time-end">${io.start + io.dur}</div>
                    </div>`;
                });
                
                html += '</div></div>';
            }

            out.innerHTML = html;
            document.getElementById('total-time').textContent = totalTime - 1;
        }

        function renderStats(procs, totalTime) {
            const statsOutput = document.getElementById('stats-output');
            
            let totalTurnaround = 0;
            let totalWaiting = 0;
            let completedProcs = 0;
            
            let statsHtml = `
                <div class="stats-card">
                    <h3><i class="fas fa-chart-pie"></i> Statistiques par Processus</h3>
            `;
            
            procs.forEach(p => {
                if (p.fin > 0) {
                    completedProcs++;
                    const turnaround = p.fin - p.startArr;
                    const waiting = p.waitingTime;
                    
                    totalTurnaround += turnaround;
                    totalWaiting += waiting;

                    statsHtml += `
                        <div class="stat-item">
                            <span class="stat-label">${p.id} - Temps Rotation</span>
                            <span class="stat-value">${turnaround} ms</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">${p.id} - Temps Attente</span>
                            <span class="stat-value">${waiting} ms</span>
                        </div>
                    `;
                }
            });
            
            statsHtml += '</div>';

            // Calcul des moyennes
            const avgTurnaround = completedProcs > 0 ? (totalTurnaround / completedProcs).toFixed(2) : '0.00';
            const avgWaiting = completedProcs > 0 ? (totalWaiting / completedProcs).toFixed(2) : '0.00';
            
            statsHtml += `
                <div class="stats-card">
                    <h3><i class="fas fa-tachometer-alt"></i> Métriques Globales</h3>
                    <div class="stat-item">
                        <span class="stat-label">Temps Total</span>
                        <span class="stat-value">${totalTime - 1} ms</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Processus Complétés</span>
                        <span class="stat-value">${completedProcs}/${procs.length}</span>
                    </div>
                    <div style="height: 2px; background: var(--primary); margin: 15px 0;"></div>
                    <div class="stat-item" style="background: #f8f9fa; border-radius: 8px; padding: 15px;">
                        <span class="stat-label">Moyenne Temps Rotation</span>
                        <span class="stat-value" style="color: var(--primary);">${avgTurnaround} ms</span>
                    </div>
                    <div class="stat-item" style="background: #f8f9fa; border-radius: 8px; padding: 15px;">
                        <span class="stat-label">Moyenne Temps Attente</span>
                        <span class="stat-value" style="color: var(--primary);">${avgWaiting} ms</span>
                    </div>
                </div>
            `;

            statsOutput.innerHTML = statsHtml;
        }

        function exportGantt() {
            alert('Fonctionnalité d\'export à venir.');
        }

        // Initialisation
        document.addEventListener('DOMContentLoaded', function() {
            updateStats();
            // Ajouter quelques processus par défaut
            addProcess();
            addProcess();
        });
    