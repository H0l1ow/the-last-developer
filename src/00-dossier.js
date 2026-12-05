// Structured dossier renderer. Data comes exclusively from cv.json.
function recordContent(s, container) {
    for (const r of s.records) {
        const d = document.createElement('div');
        d.className = 'record';
        const h = document.createElement('div');
        h.className = 'mono';
        h.textContent = r.title;
        d.append(h);
        if (r.body) {
            const p = document.createElement('p');
            p.textContent = r.body;
            d.append(p);
        }
        if (r.bullets) {
            const ul = document.createElement('ul');
            for (const text of r.bullets) {
                const li = document.createElement('li');
                li.textContent = text;
                ul.append(li);
            }
            d.append(ul);
        }
        if (r.skills) {
            for (const [name, n] of r.skills) {
                const row = document.createElement('div');
                row.className = 'skill-row';
                const label = document.createElement('span');
                label.textContent = name;
                const level = document.createElement('span');
                level.className = 'skill-level';
                level.setAttribute('aria-label', `${n}/3 — ${CV.levels[n]}`);
                level.title = CV.levels[n];
                for (let i = 1; i <= 3; i++) {
                    const dot = document.createElement('i');
                    dot.className = i <= n ? 'on' : '';
                    dot.setAttribute('aria-hidden', 'true');
                    level.append(dot);
                }
                const text = document.createElement('small');
                text.textContent = `${n}/3`;
                level.append(text);
                row.append(label, level);
                d.append(row);
            }
        }
        if (r.links) {
            for (const [label, url, display] of r.links) {
                const row = document.createElement('div');
                row.className = 'contact-row';
                const name = document.createElement('span');
                name.textContent = label;
                const a = document.createElement('a');
                a.textContent = display;
                a.href = url;
                if (url.startsWith('https://')) {
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                }
                row.append(name, a);
                d.append(row);
            }
        }
        container.append(d);
    }
    if (s.key === 'skills') {
        const legend = document.createElement('p');
        legend.className = 'skill-legend';
        legend.textContent = '1 Fundamentals · 2 Routine tasks · 3 Independent work';
        container.append(legend);
    }
}

function printPublicCV() {
    if (stage === 'intro')
        start(false);
    if (stage === 'ending')
        leaveEnding();
    if (!dialog || activeRecord)
        openRecord(null, false);
    window.print();
}
// Direct CV follows the source resume, independently of the six game sectors.
function renderFullCV(container) {
    const r = CV.records;
    const header = document.createElement('div');
    header.className = 'cv-contact-header';
    for (const row of r.contact.records) {
        recordContent({ records: [row] }, header);
    }
    container.append(header);
    const sections = [
        { title: 'About Me', records: r.profile.records },
        { title: 'Education', records: r.education.records.slice(0, 2) },
        {
            title: 'Professional Experience',
            records: [...r.experience.records.slice(0, -1), ...r.projects.records.slice(0, 2), r.experience.records.at(-1)]
        },
        { key: 'skills', title: 'Hard Skills', records: r.skills.records },
        { title: 'Soft Skills', records: r.projects.records.slice(2) },
        { title: 'Certificates', records: r.education.records.slice(2, 3) },
        { title: 'Languages', records: r.education.records.slice(3) }
    ];
    for (const section of sections) {
        const d = document.createElement('section');
        d.className = 'cvsection';
        const h = document.createElement('h3');
        h.textContent = section.title;
        d.append(h);
        recordContent(section, d);
        container.append(d);
    }
}
