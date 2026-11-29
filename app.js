(() => {
  const tsiCards=(window.TSI_FLASHCARDS||[]).map(card=>({
    id:card.id,subject:"The Science of Intelligence",topicId:`tsi_class_${card.class}`,topic:({1:"Class 1 · Concepts",2:"Class 2 · Supervised learning",3:"Class 3 · Deep learning",4:"Class 4 · Python & genetic algorithms"})[card.class],chapter:`Class ${card.class}`,difficulty:0,title:card.term,question:card.term,answer:card.definition,starred:card.starred,sourceType:"tsi-flashcards",source:"Science of Intelligence flashcards",markerType:"flashcard"
  }));
  const bank = [...(window.COURSE_BANK || []), ...(window.CCA_QUESTION_BANK || []), ...tsiCards];
  const topics = [...(window.COURSE_TOPICS || []), ...(window.CCA_TOPICS || []), ...(window.TSI_TOPICS || [])];
  const topicById = Object.fromEntries(topics.map(topic => [topic.id, topic]));
  const subjects = [...new Set(bank.map(q => q.subject || "Other"))].sort((a,b)=>a.localeCompare(b));
  const levels = ["Easy", "Medium", "Hard", "Advanced"];
  const storageBase = "m8-ai-study-v2";
  let activeUserId = null;
  let storageKey = `${storageBase}:guest`;
  if (!localStorage.getItem(storageKey) && localStorage.getItem(storageBase)) localStorage.setItem(storageKey,localStorage.getItem(storageBase));
  let cloudSaveTimer = null;
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const freshState = () => ({version:1, adaptiveLevel:0, correctStreak:0, wrongStreak:0, stats:Object.fromEntries(topics.map(t => [t.id,{history:[],rightStreak:0,wrongStreak:0,level:0}])), activity:[], feedback:[], recentIds:[], answered:0});
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || saved.version !== 1) return freshState();
      const next = freshState();
      next.adaptiveLevel = Math.max(0,Math.min(3,Number(saved.adaptiveLevel)||0));
      next.correctStreak = Number(saved.correctStreak)||0;
      next.wrongStreak = Number(saved.wrongStreak)||0;
      next.answered = Number(saved.answered) || 0;
      next.activity = Array.isArray(saved.activity) ? saved.activity.slice(0,12) : [];
      next.feedback = Array.isArray(saved.feedback) ? saved.feedback.slice(0,200) : [];
      next.recentIds = Array.isArray(saved.recentIds) ? saved.recentIds.slice(0,12) : [];
      for (const t of topics) if (saved.stats?.[t.id]) next.stats[t.id] = {...next.stats[t.id],...saved.stats[t.id]};
      return next;
    } catch { return freshState(); }
  }
  let state = loadState();
  let currentQuestion = null;
  let forcedQuestionId = null;
  let manualChallenge = false;
  let lastWorkingField = null;
  let questionNo = 0;
  const accuracy = id => {
    const history = state.stats[id].history;
    return history.length ? Math.round(history.filter(item => item.correct).length / history.length * 100) : 0;
  };
  const sourceType = q => q.sourceType || (q.id.startsWith("book-") ? "booklet" : "papers");
  const subjectOf = q => q.subject || "Other";
  const sourceName = type => ({booklet:"Exercise booklet",papers:"Past papers","cca-bank":"CCA course bank","tsi-flashcards":"TSI flashcards"}[type] || type.replace(/[-_]/g," ").replace(/\b\w/g,letter=>letter.toUpperCase()));
  function noteKey(questionId) { return `m8-note:${activeUserId||"guest"}:${questionId}`; }
  function getNote(questionId) { return localStorage.getItem(noteKey(questionId))||localStorage.getItem(`m8-note-${questionId}`)||""; }
  function saveState() {
    localStorage.setItem(storageKey, JSON.stringify(state));
    if (activeUserId && window.M8_AUTH?.enabled) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer=setTimeout(()=>{
        const notes={};
        const prefix=`m8-note:${activeUserId}:`;
        for(let index=0;index<localStorage.length;index++) {
          const key=localStorage.key(index);
          if(key?.startsWith(prefix)) notes[key.slice(prefix.length)]=localStorage.getItem(key);
        }
        window.M8_AUTH.saveProgress(activeUserId,{...state,notes}).catch(error=>{
        console.warn("Could not sync study progress",error.message);
        const status=$("accountStatus"); if(status) status.textContent="Progress is saved on this device. Cloud sync failed; check your connection.";
        });
      },700);
    }
  }
  function pdfUrl(file,page) { return `${file}#page=${page}&toolbar=1&navpanes=0`; }
  function pageImage(file,page) {
    const name=file.split("/").pop().replace(/\.pdf$/i,"");
    return `materials/page-images/${name}-p${String(page).padStart(2,"0")}.png`;
  }
  function practiceImage(q) {
    if(!q.solutionSame) return pageImage(q.file,q.page);
    const name=q.file.split("/").pop().replace(/\.pdf$/i,"");
    return `materials/practice-pages/${name}-p${String(q.page).padStart(2,"0")}.svg`;
  }

  function renderTopics(containerId, topicList=topics) {
    $(containerId).innerHTML = topicList.map(topic => {
      const history = state.stats[topic.id].history;
      const count = history.length, pct = accuracy(topic.id);
      const exercises = bank.filter(q => q.topicId === topic.id).length;
      const evidence=count>=3?(pct>=80?"Strength":pct<=50?"Review focus":"Developing"):(count?"Building evidence":"Not practised yet");
      const evidenceClass=count>=3&&pct>=80?"strong":count>=3&&pct<=50?"review":count?"building":"new";
      const topicSubject=topic.subject||subjectOf(bank.find(q=>q.topicId===topic.id)||{});
      return `<div class="topic-card"><div class="topic-top"><div><div class="topic-name">${escapeHtml(topic.name)}</div><div class="topic-meta">${subjects.length>1?`${escapeHtml(topicSubject)} · `:""}${count} assessed attempt${count===1?"":"s"} · ${exercises} questions</div></div><span class="topic-level">${levels[state.stats[topic.id].level]}</span></div><div class="progress-track"><div class="progress-fill" style="width:${count?pct:0}%"></div></div><div class="topic-foot"><span class="topic-evidence ${evidenceClass}">${evidence}</span><span>${count?pct+"% correct":"—"}</span></div></div>`;
    }).join("");
  }
  function overallLevel() {
    return state.adaptiveLevel;
  }
  function renderOverview() {
    const all = topics.flatMap(t => state.stats[t.id].history);
    const correct = all.filter(x=>x.correct).length;
    $("statAnswered").textContent = state.answered;
    $("statAccuracy").innerHTML = all.length ? `${Math.round(correct/all.length*100)}% <small>Marked answers · your reviews</small>` : `— <small>no data yet</small>`;
    $("statTopics").innerHTML = `${topics.filter(t=>state.stats[t.id].history.length).length} <small>of ${topics.length}</small>`;
    $("statLevel").textContent = levels[overallLevel()];
    if ($("subjectsCount")) $("subjectsCount").textContent = `${subjects.length} subject${subjects.length===1?"":"s"} in your workspace`;
    if ($("panelSubject")) $("panelSubject").textContent = subjects[0] || "Add your first subject";
    if ($("panelSubjectsCount")) $("panelSubjectsCount").textContent = `${subjects.length} subject${subjects.length===1?"":"s"} ready to study`;
    if ($("panelSubjectMark")) $("panelSubjectMark").textContent = (subjects[0]||"+").slice(0,1).toUpperCase();
    const overview=$("overviewTopics");
    overview.innerHTML=subjects.map((subject,index)=>{
      const course=coursePages.find(item=>item.subject===subject);
      const courseTopics=topics.filter(topic=>(topic.subject||subjectOf(bank.find(q=>q.topicId===topic.id)||{}))===subject);
      const questionCount=bank.filter(q=>subjectOf(q)===subject).length;
      return `<section class="overview-subject"><div class="overview-subject-head"><div><div class="section-kicker">SUBJECT WORKSPACE</div><h3>${escapeHtml(subject)}</h3><p>${courseTopics.length} topics · ${questionCount.toLocaleString()} study items</p></div><button class="overview-subject-link" data-open-course="${course?.screenId||""}">Open subject&nbsp; →</button></div><div class="topics" id="overview-subject-${index}"></div></section>`;
    }).join("");
    subjects.forEach((subject,index)=>{
      const courseTopics=topics.filter(topic=>(topic.subject||subjectOf(bank.find(q=>q.topicId===topic.id)||{}))===subject);
      renderTopics(`overview-subject-${index}`,courseTopics);
    });
    overview.querySelectorAll("[data-open-course]").forEach(button=>button.addEventListener("click",()=>{
      if(button.dataset.openCourse) showScreen(button.dataset.openCourse);
    }));
  }
  function showScreen(name) {
    document.querySelectorAll(".screen").forEach(screen => screen.classList.toggle("visible",screen.id===name));
    document.querySelectorAll(".nav button").forEach(button => button.classList.toggle("active",button.dataset.screen===name||button.dataset.coursePage===name));
    const course=coursePages.find(item=>item.screenId===name);
    $("crumbName").textContent = course?.subject || ({overview:"Home",practice:"Practice",library:"Study bank",progress:"Progress"})[name] || "Home";
    if (name === "overview") renderOverview();
    if (name === "progress") renderProgress();
    if (name === "library") renderLibrary();
    if (name === "practice" && !currentQuestion) nextQuestion();
    if (course) renderCoursePage(course);
    window.scrollTo({top:0,behavior:"smooth"});
  }
  const shortSubjectName=subject=>({"Business and Economics Calculus":"BEC","Consumer Computer Applications":"CCCA","The Science of Intelligence":"TSI"}[subject]||subject.split(/\s+/).map(word=>word[0]).join("").toUpperCase());
  const coursePages=subjects.map((subject,index)=>({subject,shortName:shortSubjectName(subject),slug:`course-${index}`,screenId:`course-page-${index}`}));
  function buildCoursePages() {
    const nav=$("subjectNavItems");
    nav.innerHTML=coursePages.map(course=>`<button type="button" data-course-page="${course.screenId}" title="${escapeHtml(course.subject)}" aria-label="${escapeHtml(course.subject)}">${escapeHtml(course.shortName)}</button>`).join("");
    const content=document.querySelector(".content");
    for(const course of coursePages) {
      const section=document.createElement("section");section.id=course.screenId;section.className="screen course-page";
      section.innerHTML=`<div class="course-page-head"><div class="eyebrow"><span class="eyebrow-dot"></span> COURSE WORKSPACE</div><h1>${escapeHtml(course.subject)}</h1><p class="lead">A dedicated space for ${escapeHtml(course.subject)}: practise its topics, track your progress, and see what to revisit.</p><div class="course-page-actions"><button class="primary" data-course-practice="${escapeHtml(course.subject)}">Start ${escapeHtml(course.subject)} practice&nbsp; →</button><button class="select-pill" data-course-bank="${escapeHtml(course.subject)}">Browse this course’s question bank</button>${course.subject==="The Science of Intelligence"?`<a class="select-pill course-source-link" href="materials/science-of-intelligence-flashcards.pdf" target="_blank" rel="noopener">Open original flashcards PDF ↗</a>`:""}</div><div class="course-page-stats"><div class="course-stat"><span>Questions in course</span><strong id="${course.slug}-question-count">—</strong></div><div class="course-stat"><span>Topics</span><strong id="${course.slug}-topic-count">—</strong></div><div class="course-stat"><span>Questions answered</span><strong id="${course.slug}-answered">0</strong></div><div class="course-stat"><span>Current course level</span><strong id="${course.slug}-level">Easy</strong></div></div></div><div class="section-head"><div><h2>Course topics</h2><p>Topic-level strengths and review areas for this subject.</p></div></div><div class="course-page-topics" id="${course.slug}-topics"></div>`;
      content.appendChild(section);
    }
    nav.querySelectorAll("[data-course-page]").forEach(button=>button.addEventListener("click",()=>showScreen(button.dataset.coursePage)));
    document.querySelectorAll("[data-course-practice]").forEach(button=>button.addEventListener("click",()=>{
      $("subjectSelect").value=button.dataset.coursePractice;$("topicSelect").value="all";$("sourceSelect").value="all";currentQuestion=null;showScreen("practice");
    }));
    document.querySelectorAll("[data-course-bank]").forEach(button=>button.addEventListener("click",()=>{
      $("librarySubject").value=button.dataset.courseBank;$("libraryTopic").value="all";$("librarySource").value="all";showScreen("library");
    }));
  }
  function renderCoursePage(course) {
    const courseTopics=topics.filter(topic=>(topic.subject||subjectOf(bank.find(q=>q.topicId===topic.id)||{}))===course.subject);
    const courseQuestions=bank.filter(q=>subjectOf(q)===course.subject);
    const history=courseTopics.flatMap(topic=>state.stats[topic.id].history);
    const answered=history.length, correct=history.filter(item=>item.correct).length;
    const courseLevel=courseTopics.length?Math.round(courseTopics.reduce((sum,topic)=>sum+state.stats[topic.id].level,0)/courseTopics.length):0;
    $(`${course.slug}-question-count`).textContent=courseQuestions.length.toLocaleString();
    $(`${course.slug}-topic-count`).textContent=courseTopics.length;
    $(`${course.slug}-answered`).textContent=answered;
    $(`${course.slug}-level`).textContent=answered?levels[courseLevel]:"Easy";
    renderTopics(`${course.slug}-topics`,courseTopics);
  }
  function populateTopicFilters() {
    const opts = topics.map(t=>`<option value="${escapeHtml(t.id)}">${subjects.length>1?`${escapeHtml(t.subject||"Subject")} · `:""}${escapeHtml(t.name)}</option>`).join("");
    const subjectOpts=subjects.map(subject=>`<option value="${escapeHtml(subject)}">${escapeHtml(subject)}</option>`).join("");
    $("subjectSelect").innerHTML = `<option value="all">All subjects</option>${subjectOpts}`;
    $("librarySubject").innerHTML = `<option value="all">All subjects</option>${subjectOpts}`;
    $("topicSelect").innerHTML = `<option value="all">All topics</option>${opts}`;
    $("libraryTopic").innerHTML = `<option value="all">All topics</option>${opts}`;
    const sourceOpts=[...new Set(bank.map(sourceType))].map(type=>`<option value="${escapeHtml(type)}">${escapeHtml(sourceName(type))}</option>`).join("");
    $("sourceSelect").innerHTML=`<option value="all">All sources</option>${sourceOpts}`;
    $("librarySource").innerHTML=`<option value="all">All sources</option>${sourceOpts}`;
  }
  function chooseQuestion() {
    if (forcedQuestionId) {
      const q = bank.find(item=>item.id===forcedQuestionId);
      forcedQuestionId = null;
      if (q) { manualChallenge=q.markerType==="flashcard"?false:q.difficulty!==state.adaptiveLevel; return q; }
    }
    manualChallenge=false;
    const subjectFilter = $("subjectSelect").value;
    const topicFilter = $("topicSelect").value;
    const sourceFilter = $("sourceSelect").value;
    let candidates = bank.filter(q => q.practiceSafe!==false && (subjectFilter==="all" || subjectOf(q)===subjectFilter) && (topicFilter==="all" || q.topicId===topicFilter) && (sourceFilter==="all" || sourceType(q)===sourceFilter));
    const levelPool=candidates.filter(q=>q.markerType==="flashcard"||q.difficulty===state.adaptiveLevel);
    if(!levelPool.length) return null;
    const unseen = levelPool.filter(q=>!state.recentIds.includes(q.id));
    const pool=unseen.length?unseen:levelPool;
    const q = pool[Math.floor(Math.random()*pool.length)];
    state.recentIds.unshift(q.id); state.recentIds = state.recentIds.slice(0,8); saveState();
    return q;
  }
  function nextQuestion() {
    currentQuestion = chooseQuestion();
    if (!currentQuestion) { renderNoQuestion(); renderMeter(); return; }
    questionNo++;
    renderQuestion();
  }
  function renderQuestion() {
    const q=currentQuestion, topic=topicById[q.topicId], solvedPaper=q.solutionSame;
    if(q.markerType === "flashcard") { renderFlashcard(q,topic); return; }
    if(q.markerType === "answer-key") { renderKeyedQuestion(q,topic); return; }
    const keyMarkup=q.solutionFile
      ? `<div class="source-note" id="solutionLockNote">The worked solution unlocks after AI marks your answer.</div><div id="solutionAccess" hidden><button class="solution-toggle" id="solutionToggle">＋ Show worked solution</button><div class="solution-viewer" id="solutionViewer"><img class="exercise-image" alt="Worked solution for ${escapeHtml(q.title)}" src="${escapeHtml(pageImage(q.solutionFile,q.solutionPage))}" loading="lazy"></div></div>`
      : `<div class="source-note" id="solutionLockNote">No separate worked solution was supplied. AI will assess your work against the question and flag uncertain marks for review.</div>`;
    const sourceMarkup=solvedPaper
      ? `<div id="sourceAccess" hidden><a class="library-action" target="_blank" rel="noopener" href="${escapeHtml(pdfUrl(q.file,q.page))}">Open original solved paper ↗</a></div>`
      : `<a class="library-action" target="_blank" rel="noopener" href="${escapeHtml(pdfUrl(q.file,q.page))}">Open full source PDF ↗</a>`;
    const symbols=[
      ["2×2","⎡□  □⎤\\n⎣□  □⎦",12,1],["3×3","⎡□ □ □⎤\\n⎢□ □ □⎥\\n⎣□ □ □⎦",22,1],
      ["(","("],[")",")"],["[","["],["]","]"],["a/b","()/()",4],["xʸ","()^()",4],["√","√()",1],["ⁿ√","ⁿ√()",1],["=","="],
      ["x","x"],["y","y"],["z","z"],["0","0"],["1","1"],["2","2"],["3","3"],["4","4"],["5","5"],["6","6"],["7","7"],["8","8"],["9","9"],
      ["+","+"],["−","−"],["×","×"],["÷","÷"],["±","±"],["%","%"],["<","<"],[">",">"],["≤","≤"],["≥","≥"],["≠","≠"],["≈","≈"],
      ["π","π"],["e","e"],["∞","∞"],["Δ","Δ"],["∂","∂"],["∑","∑"],["∫","∫"],["ln","ln()",1],["log","log()",1],["sin","sin()",1],["cos","cos()",1],["tan","tan()",1],
      [".","."],[",",","],[";",";"],["^","^"]
    ];
    $("questionCard").innerHTML = `<div class="question-top"><div class="tag-row"><span class="tag">${escapeHtml(topic.name)}</span><span class="tag gray">${levels[q.difficulty]}</span></div><span class="question-number">EXERCISE ${String(questionNo).padStart(2,"0")}</span></div><h2>${escapeHtml(q.title)}</h2><div class="question-desc">${escapeHtml(q.source)}${q.page?` · page ${q.page}`:""}</div>${manualChallenge?`<div class="source-note">Selected from the study bank as a ${levels[q.difficulty]} challenge. Manual challenges do not change your adaptive level.</div>`:""}<img class="exercise-image" alt="${escapeHtml(q.title)} from the course PDF" src="${escapeHtml(practiceImage(q))}" fetchpriority="high">${sourceMarkup}${keyMarkup}<label class="working-label" for="workingBox">Your working / answer</label><textarea class="working-box" id="workingBox" placeholder="Type your steps or final answer here…"></textarea><div class="symbol-toolbar"><div class="symbol-toolbar-head"><span class="symbol-label">MATHS KEYBOARD</span><span class="keyboard-hint">Click a key to insert it in your working</span></div><div class="symbol-keys">${symbols.map(([label,value,back=0,select=0])=>`<button type="button" class="symbol-key" data-symbol="${escapeHtml(value).replace(/\\n/g,"&#10;")}" data-cursor-back="${back}" data-select-next="${select}" title="Insert ${escapeHtml(label)}">${escapeHtml(label)}</button>`).join("")}</div></div><div class="hint">A local AI model compares your work with the exercise and supplied solution where available. It can make mistakes, so review and challenge its mark.</div><div class="assessment-row" id="assessmentRow"><button class="primary ai-grade-button" id="aiGradeButton">✦&nbsp; Mark my answer with AI</button><span id="aiGradeStatus" aria-live="polite"></span></div><div class="feedback" id="feedback"></div><div class="next-row" id="nextRow"><button class="primary" id="nextButton">Next exercise&nbsp; →</button></div>`;
    const subjectType=(q.keyboardType||subjectOf(q)).toLowerCase();
    if(!/math|calculus|physics/.test(subjectType)) $("questionCard").querySelector(".symbol-toolbar")?.remove();
    const area=$("workingBox");
    area.addEventListener("focus",()=>{lastWorkingField=area;});
    $("aiGradeButton").addEventListener("click",gradeWithAI);
    document.querySelectorAll("[data-symbol]").forEach(button=>button.addEventListener("click",()=>{
      const input=lastWorkingField||$("workingBox"), symbol=button.dataset.symbol;
      if(!input) return;
      const start=input.selectionStart??input.value.length, end=input.selectionEnd??input.value.length;
      input.focus(); input.setRangeText(symbol,start,end,"end");
      const cursor=Math.max(start,input.selectionStart-Number(button.dataset.cursorBack||0));
      const select=Number(button.dataset.selectNext||0);
      input.setSelectionRange(cursor,cursor+select);
    }));
    if(q.solutionFile) $("solutionToggle")?.addEventListener("click",()=>{
      const viewer=$("solutionViewer"), opened=viewer.classList.toggle("open");
      $("solutionToggle").textContent=opened?"− Hide worked solution":"＋ Show worked solution";
    });
    renderMeter();
  }
  function renderFlashcard(q,topic) {
    const cardLevel=levels[state.adaptiveLevel];
    $("questionCard").innerHTML=`<div class="question-top"><div class="tag-row"><span class="tag">${escapeHtml(topic.name)}</span><span class="tag gray">${cardLevel} · self-check</span>${q.starred?'<span class="tag star-tag">★ Exam focus</span>':""}</div><span class="question-number">TSI FLASHCARD · ${String(questionNo).padStart(2,"0")}</span></div><div class="flashcard-face"><div class="flashcard-kicker">TERM</div><h2>${escapeHtml(q.question)}</h2><button type="button" class="primary flashcard-reveal" id="revealFlashcard">Reveal definition</button><div class="flashcard-answer" id="flashcardAnswer" hidden><div class="flashcard-kicker">DEFINITION</div><p>${escapeHtml(q.answer)}</p></div></div><label class="working-label" for="flashcardNote">Your note <span>(optional)</span></label><textarea class="working-box" id="flashcardNote" placeholder="Add a note to remember this concept…"></textarea><div class="hint">Try to recall the definition before revealing it, then rate how well you knew it.</div><div class="assessment-row flashcard-rating" id="flashcardRating" hidden><button type="button" class="assessment-button" id="flashcardGotIt">I knew it</button><button type="button" class="assessment-button review" id="flashcardReview">Review again</button></div><div class="feedback" id="feedback"></div><div class="next-row" id="nextRow"><button class="primary" id="nextButton">Next flashcard&nbsp; →</button></div>`;
    const note=$("flashcardNote");note.value=getNote(q.id);
    $("revealFlashcard").addEventListener("click",()=>{$("flashcardAnswer").hidden=false;$("flashcardRating").hidden=false;$("revealFlashcard").hidden=true;});
    const submit=known=>{ $("flashcardRating").hidden=true;$("flashcardGotIt").disabled=true;$("flashcardReview").disabled=true;recordAssessment(known,{status:known?"correct":"incorrect",confidence:"self-check",feedback:`${known?"You marked this card as known.":"Added to your review practice."} ${q.answer}`},false,note.value.trim()); };
    $("flashcardGotIt").addEventListener("click",()=>submit(true));
    $("flashcardReview").addEventListener("click",()=>submit(false));
    renderMeter();
  }
  function renderKeyedQuestion(q,topic) {
    const multiple=q.correct.length>1;
    const grid=q.grid?.length?`<div class="cca-grid"><b>Reference data</b>${q.grid.map(row=>{const rows=String(row).split(";").map((line,index)=>line.split("|").map((cell,col)=>index===0&&col===0?cell.replace(/^[^=]*=/,""):cell));return `<table><tbody>${rows.map(cells=>`<tr>${cells.map((cell,index)=>`${rows.indexOf(cells)===0?"<th>":"<td>"}${escapeHtml(cell)}${rows.indexOf(cells)===0?"</th>":"</td>"}`).join("")}</tr>`).join("")}</tbody></table>`}).join("")}</div>`:"";
    const choices=q.options.map((option,i)=>`<label class="cca-option"><input type="${multiple?"checkbox":"radio"}" name="cca-answer" value="${i}"><span class="cca-option-letter">${String.fromCharCode(65+i)}</span><span>${escapeHtml(option).replace(/`([^`]+)`/g,"<code>$1</code>")}</span></label>`).join("");
    const sourceLevelNote=q.sourceLevel===3?`<span class="source-note">The supplied bank has three levels; its top tier is divided between Hard and Advanced in M8’s four-step scale.</span>`:"";
    $("questionCard").innerHTML=`<div class="question-top"><div class="tag-row"><span class="tag">${escapeHtml(topic.name)}</span><span class="tag gray">${levels[q.difficulty]}</span></div><span class="question-number">CCA · SESSION ${String(q.session).padStart(2,"0")}</span></div><h2>${escapeHtml(q.title)}</h2><div class="question-desc">${escapeHtml(q.source)} · ${multiple?"Select all correct answers":"Select one answer"}</div>${manualChallenge?`<div class="source-note">Selected from the study bank as a ${levels[q.difficulty]} challenge. Manual challenges do not change your adaptive level.</div>`:""}${grid}<p class="cca-prompt">${escapeHtml(q.question).replace(/`([^`]+)`/g,"<code>$1</code>")}</p>${sourceLevelNote}<fieldset class="cca-choices"><legend>${multiple?"Choose every correct option":"Choose one option"}</legend>${choices}</fieldset><label class="working-label" for="ccaNote">Your notes <span>(optional)</span></label><textarea class="working-box" id="ccaNote" placeholder="Add a note for this question…"></textarea><div class="hint">This question is marked against the answer key supplied with the course material. Review the explanation after submitting; you can correct a mark if needed.</div><div class="assessment-row" id="assessmentRow"><button class="primary ai-grade-button" id="keyGradeButton">Check answer</button><span id="aiGradeStatus" aria-live="polite"></span></div><div class="feedback" id="feedback"></div><div class="next-row" id="nextRow"><button class="primary" id="nextButton">Next question&nbsp; →</button></div>`;
    const note=$("ccaNote"); note.value=getNote(q.id);
    $("keyGradeButton").addEventListener("click",()=>{
      const selected=[...document.querySelectorAll('input[name="cca-answer"]:checked')].map(el=>Number(el.value)).sort((a,b)=>a-b);
      if(!selected.length) {$("aiGradeStatus").textContent="Choose an answer first.";return;}
      const expected=[...q.correct].sort((a,b)=>a-b);
      const correct=selected.length===expected.length&&selected.every((value,index)=>value===expected[index]);
      q.userSelection=selected;
      const selectedText=selected.map(i=>`${String.fromCharCode(65+i)}. ${q.options[i]}`).join("; ");
      const correctText=expected.map(i=>`${String.fromCharCode(65+i)}. ${q.options[i]}`).join("; ");
      recordAssessment(correct,{status:correct?"correct":"incorrect",confidence:"answer key",feedback:`${correct?"Correct.":"Not quite."} ${q.explanation||""} Correct answer: ${correctText}`},false,note.value.trim());
      const feedback=$("feedback");
      feedback.innerHTML+=`<details class="attempt-review"><summary>Review your selected answer</summary><div class="attempt-review-body"><p><b>Your answer:</b> ${escapeHtml(selectedText)}</p><p><b>Answer key:</b> ${escapeHtml(correctText)}</p></div></details>`;
      {
        const correctionValue=!correct;
        feedback.insertAdjacentHTML("beforeend",`<div class="attempt-review-body"><button type="button" class="text-button" id="ccaCorrectMark">${correctionValue?"I got this right":"I think this should be incorrect"}</button><span id="ccaCorrectionStatus" class="attempt-review-status" aria-live="polite"></span></div>`);
        $("ccaCorrectMark").addEventListener("click",()=>{
          const attempt=state.stats[q.topicId].history.at(-1);
          if(!attempt||attempt.correct===correctionValue)return;
          const entry=attempt; entry.correct=correctionValue;entry.corrected=true;entry.resolvedByStudent=true;
          const activity=state.activity.find(item=>item.attemptId===entry.attemptId);if(activity){activity.correct=correctionValue;activity.corrected=true;activity.resolvedByStudent=true;}
          // Rebuild adaptive counters from this topic's attempt history so a correction updates its displayed accuracy.
          const stat=state.stats[q.topicId];
          stat.level=entry.levelBefore;stat.rightStreak=entry.rightStreakBefore;stat.wrongStreak=entry.wrongStreakBefore;
          if(correctionValue){stat.rightStreak++;stat.wrongStreak=0;if(stat.rightStreak>=2&&stat.level<3){stat.level++;stat.rightStreak=0;}}else{stat.wrongStreak++;stat.rightStreak=0;if(stat.wrongStreak>=2&&stat.level>0){stat.level--;stat.wrongStreak=0;}}
          if(!entry.manualChallenge){state.adaptiveLevel=entry.adaptiveLevelBefore;state.correctStreak=entry.correctStreakBefore;state.wrongStreak=entry.wrongStreakGlobalBefore;if(correctionValue){state.correctStreak++;state.wrongStreak=0;if(state.correctStreak>=2&&state.adaptiveLevel<3){state.adaptiveLevel++;state.correctStreak=0;}}else{state.wrongStreak++;state.correctStreak=0;if(state.wrongStreak>=2&&state.adaptiveLevel>0){state.adaptiveLevel--;state.wrongStreak=0;}}}
          entry.levelAfter=stat.level;entry.adaptiveLevelAfter=state.adaptiveLevel;
          const correctionNote=note.value.trim();entry.note=correctionNote;if(activity)activity.note=correctionNote;
          localStorage.setItem(noteKey(q.id),correctionNote);saveState();
          $("ccaCorrectionStatus").textContent="Mark corrected; your progress has been updated.";
          $("ccaCorrectMark").disabled=true;renderOverview();renderMeter();renderProgress();const activeCourse=coursePages.find(item=>item.screenId===document.querySelector(".screen.visible")?.id);if(activeCourse)renderCoursePage(activeCourse);
        });
      }
    });
    renderMeter();
  }
  async function gradeWithAI() {
    const answer=$("workingBox").value.trim(), button=$("aiGradeButton"), status=$("aiGradeStatus");
    if(!answer) { status.textContent="Enter your working or answer first."; return; }
    if(location.protocol==="file:") { status.textContent="AI marking needs the local M8 server. Start it with Start M8 Study.command and open the address it prints."; return; }
    button.disabled=true; button.textContent="AI is marking your answer…"; status.textContent="Comparing your work with the question and solution using the local model."; status.classList.remove("ai-error");
    try {
      const response=await fetch("/api/grade",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({questionId:currentQuestion.id,answer})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"The AI marker could not complete this check.");
      status.textContent="";
      if(result.status==="needs_review") showNeedsReview(result);
      else recordAssessment(result.status==="correct",result,false);
    } catch(error) {
      button.disabled=false; button.innerHTML="✦&nbsp; Mark my answer with AI";
      status.textContent=error.message||"Could not reach the AI marker. Check that the local server is running.";
      status.classList.add("ai-error");
    }
  }
  function unlockSolutions() {
    $("solutionAccess")?.removeAttribute("hidden");
    $("sourceAccess")?.removeAttribute("hidden");
    $("solutionLockNote")?.remove();
  }
  function showNeedsReview(aiResult) {
    unlockSolutions(); if($("assessmentRow")) $("assessmentRow").style.display="none";
    const feedback=$("feedback"); feedback.className="feedback show uncertain";
    const pendingNote=getNote(currentQuestion.id);
    const reviewPrompt=currentQuestion.solutionFile?"The worked solution is now available. Review it, then choose how this answer should count.":"No supplied answer key is available. Review your work, then choose how this answer should count.";
    feedback.innerHTML=`<div class="ai-grade-result"><span class="ai-grade-label">AI needs a second look</span><span class="ai-confidence">${q.markerType==="answer-key"?"Supplied answer key":q.markerType==="flashcard"?"Self-check":`${escapeHtml(aiResult.confidence)} confidence`}</span></div><p class="ai-feedback-copy">${escapeHtml(aiResult.feedback)}</p><p class="ai-caution">${reviewPrompt}</p><div class="attempt-review-body"><label for="attemptNote">Your note <span>(optional)</span></label><textarea id="attemptNote" maxlength="500" placeholder="Add a note for yourself or explain your reasoning…">${escapeHtml(pendingNote)}</textarea><div class="attempt-review-actions"><button type="button" class="assessment-button" id="reviewCorrect">I got it right</button><button type="button" class="assessment-button review" id="reviewIncorrect">I need more practice</button><button type="button" class="text-button" id="savePendingNote">Save note</button></div><div class="attempt-review-status" id="attemptReviewStatus" aria-live="polite"></div></div>`;
    $("reviewCorrect").addEventListener("click",()=>recordAssessment(true,aiResult,true,$("attemptNote").value.trim()));
    $("reviewIncorrect").addEventListener("click",()=>recordAssessment(false,aiResult,true,$("attemptNote").value.trim()));
    $("savePendingNote").addEventListener("click",()=>{
      localStorage.setItem(noteKey(currentQuestion.id),$("attemptNote").value.trim());
      $("attemptReviewStatus").textContent="Note saved in this browser for this question.";
    });
  }
  function recordAssessment(correct,aiResult,resolvedByStudent=false,initialNote="") {
    const q=currentQuestion, topic=topicById[q.topicId], stat=state.stats[q.topicId];
    const attemptId=`${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    const priorAdaptation={level:stat.level,rightStreak:stat.rightStreak,wrongStreak:stat.wrongStreak};
    const priorGlobal={level:state.adaptiveLevel,correctStreak:state.correctStreak,wrongStreak:state.wrongStreak};
    stat.history.push({
      attemptId,correct,originalCorrect:correct,corrected:false,manualChallenge,level:q.difficulty,
      aiStatus:aiResult.status,aiConfidence:aiResult.confidence,aiFeedback:aiResult.feedback,resolvedByStudent,
      levelBefore:priorAdaptation.level,rightStreakBefore:priorAdaptation.rightStreak,wrongStreakBefore:priorAdaptation.wrongStreak,
      adaptiveLevelBefore:priorGlobal.level,correctStreakBefore:priorGlobal.correctStreak,wrongStreakGlobalBefore:priorGlobal.wrongStreak,note:initialNote
    });
    if(stat.history.length>40) stat.history.shift();
    let change="";
    if(correct) {
      stat.rightStreak++; stat.wrongStreak=0;
      if(stat.rightStreak>=2 && stat.level<3) {stat.level++;stat.rightStreak=0;change=` Two correct in a row: ${topic.name} is now ${levels[stat.level]}.`;}
    } else {
      stat.wrongStreak++; stat.rightStreak=0;
      if(stat.wrongStreak>=2 && stat.level>0) {stat.level--;stat.wrongStreak=0;change=` Two in a row to review: ${topic.name} is now ${levels[stat.level]}.`;}
    }
    let globalChange="";
    if(!manualChallenge) {
      if(correct) {
        state.correctStreak++; state.wrongStreak=0;
        if(state.correctStreak>=2&&state.adaptiveLevel<3) {state.adaptiveLevel++;state.correctStreak=0;globalChange=` Your overall adaptive level is now ${levels[state.adaptiveLevel]} after two correct answers in a row.`;}
      } else {
        state.wrongStreak++; state.correctStreak=0;
        if(state.wrongStreak>=2&&state.adaptiveLevel>0) {state.adaptiveLevel--;state.wrongStreak=0;globalChange=` Your overall adaptive level stepped down to ${levels[state.adaptiveLevel]} after two answers to review.`;}
      }
    }
    state.answered++;
    state.activity.unshift({attemptId,subject:subjectOf(q),topic:topic.name,title:q.title,correct,originalCorrect:correct,corrected:false,aiStatus:aiResult.status,markerType:q.markerType||"ai",resolvedByStudent,note:initialNote}); state.activity=state.activity.slice(0,12); localStorage.setItem(noteKey(q.id),initialNote); saveState();
    unlockSolutions();
    if($("assessmentRow")) $("assessmentRow").style.display="none";
    if($("flashcardRating")) $("flashcardRating").hidden=true;
    const feedback=$("feedback"); feedback.className=`feedback show ${correct?"good":"bad"}`;
    const markerName=q.markerType==="flashcard"?"Self-check":q.markerType==="answer-key"?"Answer key":"AI";
    const aiLabel=resolvedByStudent?`${markerName} needs review · You marked it ${correct?"correct":"for review"}`:`${markerName} marked this ${correct?"correct":"incorrect"}`;
    const pendingNote=initialNote||getNote(q.id);
    const reviewCaution=q.markerType==="flashcard"?"Flashcard progress is based on your self-rating.":q.markerType==="answer-key"?"This result uses the supplied answer key. Review the explanation and correct the mark if the key appears wrong.":q.solutionFile?"Review the supplied solution. AI marking can make mistakes.":"No supplied answer key is available. AI marking can make mistakes, so review your work before accepting the result.";
    feedback.innerHTML=`<div class="ai-grade-result"><span class="ai-grade-label">${escapeHtml(aiLabel)}</span><span class="ai-confidence">${q.markerType==="answer-key"?"Supplied answer key":q.markerType==="flashcard"?"Self-check":`${escapeHtml(aiResult.confidence)} confidence`}</span></div><p class="ai-feedback-copy">${escapeHtml(aiResult.feedback)}</p><p class="ai-caution">${reviewCaution}</p>${change?`<div class="adaptation-change">${escapeHtml(change)}</div>`:""}${globalChange?`<div class="adaptation-change">${escapeHtml(globalChange)}</div>`:""}<details class="attempt-review"><summary>Add a note${resolvedByStudent?"":q.markerType==="flashcard"?"":q.markerType==="answer-key"?" or challenge the answer key":" or challenge the AI mark"}</summary><div class="attempt-review-body"><label for="attemptNote">Your note <span>(optional)</span></label><textarea id="attemptNote" maxlength="500" placeholder="Add a note for yourself or explain why you disagree…">${escapeHtml(pendingNote)}</textarea><div class="attempt-review-actions"><button type="button" class="text-button" id="saveAttemptNote">Save note</button>${resolvedByStudent||q.markerType==="flashcard"?"":`<button type="button" class="text-button" id="disputeAIMark">${correct?"I think this should be marked incorrect":"I got this right"}</button>`}</div><div class="attempt-review-status" id="attemptReviewStatus" aria-live="polite"></div></div></details>`;
    $("saveAttemptNote").addEventListener("click",()=>saveAttemptNote(attemptId));
    $("disputeAIMark")?.addEventListener("click",()=>overrideAIMark(attemptId,!correct,topic));
    $("nextRow").classList.add("show");
    $("nextButton").addEventListener("click",()=>{currentQuestion=null;nextQuestion();});
    renderOverview(); renderMeter();
    const activeCourse=coursePages.find(item=>item.screenId===document.querySelector(".screen.visible")?.id);if(activeCourse)renderCoursePage(activeCourse);
  }
  function findAttempt(attemptId,topicId) {
    const history=state.stats[topicId]?.history||[];
    return {entry:history.find(item=>item.attemptId===attemptId),activity:state.activity.find(item=>item.attemptId===attemptId)};
  }
  function saveAttemptNote(attemptId) {
    const note=$("attemptNote").value.trim();
    const status=$("attemptReviewStatus");
    const found=findAttempt(attemptId,currentQuestion.topicId);
    if(found.entry) found.entry.note=note;
    if(found.activity) found.activity.note=note;
    localStorage.setItem(noteKey(currentQuestion.id),note);
    saveState();
    status.textContent=note?"Note saved in this browser for this attempt.":"Note cleared.";
  }
  function overrideAIMark(attemptId,correctedCorrect,topic) {
    const q=currentQuestion, stat=state.stats[q.topicId], found=findAttempt(attemptId,q.topicId);
    if(!found.entry||!found.activity||found.entry.correct===correctedCorrect) return;
    const note=$("attemptNote").value.trim();
    found.entry.correct=correctedCorrect; found.entry.corrected=true; found.entry.resolvedByStudent=true; found.entry.note=note;
    found.activity.correct=correctedCorrect; found.activity.corrected=true; found.activity.resolvedByStudent=true; found.activity.note=note;
    stat.level=found.entry.levelBefore;
    stat.rightStreak=found.entry.rightStreakBefore;
    stat.wrongStreak=found.entry.wrongStreakBefore;
    let change="";
    if(correctedCorrect) {stat.rightStreak++;stat.wrongStreak=0;}
    else {stat.wrongStreak++;stat.rightStreak=0;}
    if(stat.rightStreak>=2&&stat.level<3) {stat.level++;stat.rightStreak=0;change=` ${topic.name} is now ${levels[stat.level]} after two correct answers in a row.`;}
    if(stat.wrongStreak>=2&&stat.level>0) {stat.level--;stat.wrongStreak=0;change=` ${topic.name} stepped down to ${levels[stat.level]} after two answers to review.`;}
    let globalChange="";
    if(!found.entry.manualChallenge) {
      state.adaptiveLevel=found.entry.adaptiveLevelBefore;
      state.correctStreak=found.entry.correctStreakBefore;
      state.wrongStreak=found.entry.wrongStreakGlobalBefore;
      if(correctedCorrect) {state.correctStreak++;state.wrongStreak=0;}
      else {state.wrongStreak++;state.correctStreak=0;}
      if(state.correctStreak>=2&&state.adaptiveLevel<3) {state.adaptiveLevel++;state.correctStreak=0;globalChange=` Overall adaptive level is now ${levels[state.adaptiveLevel]}.`;}
      if(state.wrongStreak>=2&&state.adaptiveLevel>0) {state.adaptiveLevel--;state.wrongStreak=0;globalChange=` Overall adaptive level stepped down to ${levels[state.adaptiveLevel]}.`;}
    }
    found.entry.levelAfter=stat.level;
    found.entry.adaptiveLevelAfter=state.adaptiveLevel;
    state.feedback.unshift({attemptId,questionId:q.id,subject:subjectOf(q),topic:topic.name,source:q.source,originalLabel:found.entry.originalCorrect?"correct":"incorrect",correctedLabel:correctedCorrect?"correct":"incorrect",note,createdAt:new Date().toISOString()});
    state.feedback=state.feedback.slice(0,200);
    localStorage.setItem(noteKey(q.id),note);
    saveState();
    const feedback=$("feedback"); feedback.className=`feedback show ${correctedCorrect?"good":"bad"}`;
    feedback.innerHTML=`<div class="feedback-title">Updated after your review.</div>This answer now counts as ${correctedCorrect?"correct":"incorrect"} in your progress. Your correction was saved on this device.${change?`<div class="adaptation-change">${escapeHtml(change)}</div>`:""}${globalChange?`<div class="adaptation-change">${escapeHtml(globalChange)}</div>`:""}<details class="attempt-review" open><summary>Your note</summary><div class="attempt-review-body"><label for="attemptNote">Note for this attempt <span>(optional)</span></label><textarea id="attemptNote" maxlength="500" placeholder="Add a note for yourself…">${escapeHtml(note)}</textarea><div class="attempt-review-actions"><button type="button" class="text-button" id="saveAttemptNote">Save note</button></div><div class="attempt-review-status" id="attemptReviewStatus" aria-live="polite"></div></div></details>`;
    $("saveAttemptNote").addEventListener("click",()=>saveAttemptNote(attemptId));
    renderOverview(); renderMeter(); renderProgress();
  }
  function renderMeter() {
    const current=state.adaptiveLevel;
    $("difficultyMeter").innerHTML=levels.map((level,i)=>`<div class="meter-row ${i===current?"active":""}"><span class="meter-dot"></span>${level}${i===current?" · current":""}</div>`).join("")+(manualChallenge&&currentQuestion?`<div class="source-note">This selected question is ${levels[currentQuestion.difficulty]}; adaptive level stays ${levels[current]}.</div>`:"");
  }
  function renderNoQuestion() {
    manualChallenge=false;
    const level=levels[state.adaptiveLevel];
    const unsafePaper=bank.some(q=>q.solutionSame&&q.practiceSafe===false&&( $("sourceSelect").value==="all"||sourceType(q)===$("sourceSelect").value));
    $("questionCard").innerHTML=`<div class="empty-level"><span class="tag gray">${level} level</span><h2>No ${level} questions in this selection yet</h2><p>The adaptive queue only offers questions at your current level. Clear the topic or source filters to find available ${level} questions, or add more questions at this level. ${unsafePaper?"Some solved-paper pages are also held back until their answer text can be safely hidden.":""}</p><button type="button" class="primary" id="showAllCurrentLevel">Show all ${level} questions</button></div>`;
    $("showAllCurrentLevel").addEventListener("click",()=>{$("subjectSelect").value="all";$("topicSelect").value="all";$("sourceSelect").value="all";currentQuestion=null;nextQuestion();});
  }
  function renderLibrary() {
    const search=$("librarySearch").value.trim().toLowerCase();
    const subjectFilter=$("librarySubject").value, topicFilter=$("libraryTopic").value, sourceFilter=$("librarySource").value;
    const results=bank.filter(q=>{
      const source=sourceType(q);
      const searchable=`${subjectOf(q)} ${q.title} ${q.question||""} ${q.answer||""} ${q.topic} ${q.chapter} ${q.source}`.toLowerCase();
      return (!search||searchable.includes(search)) && (subjectFilter==="all"||subjectOf(q)===subjectFilter) && (topicFilter==="all"||q.topicId===topicFilter) && (sourceFilter==="all"||source===sourceFilter);
    });
    const resultSubjectCount=new Set(results.map(q=>subjectOf(q))).size;
    $("libraryCount").textContent=`${results.length} question${results.length===1?"":"s"} across ${resultSubjectCount} subject${resultSubjectCount===1?"":"s"} · ${results.filter(q=>q.solutionFile).length} linked solution sources`;
    const autoOpenTopics=topicFilter!=="all"||(Boolean(search)&&results.length<=15);
    const renderCard=q=>{
      const hasKey=Boolean(q.solutionFile||q.markerType==="answer-key");
      const keyLabel=q.markerType==="flashcard"?"Flashcard · reveal definition":q.markerType==="answer-key"?"Answer key + explanation included":q.solutionSame?"Solved source · answers included":hasKey?"Worked solution linked":"No separate key supplied";
      const questionHref=q.file?pdfUrl(q.file,q.page):null;
      const practiceAction=q.practiceSafe===false?`<button class="library-action primary-action" disabled title="This solved page needs answer cleanup before practice">Not ready for practice</button>`:`<button class="library-action primary-action" data-practice="${escapeHtml(q.id)}">Practise this</button>`;
      return `<article class="library-card"><div class="library-card-top"><div><div class="library-title">${escapeHtml(q.title)}</div><div class="library-topic">${escapeHtml(q.topic)} · ${escapeHtml(q.chapter)}</div></div><span class="topic-level">${q.markerType==="flashcard"?"Flashcard":levels[q.difficulty]}</span></div><div class="library-source">${escapeHtml(q.source)}${q.page?` · page ${q.page}`:""}</div><div class="library-actions">${practiceAction}${questionHref?`<a class="library-action" target="_blank" rel="noopener" href="${escapeHtml(questionHref)}">${q.solutionSame?"Open solved paper (answers included) ↗":"Open source page ↗"}</a>`:""}${q.solutionFile&&!q.solutionSame?`<a class="library-action" target="_blank" rel="noopener" href="${escapeHtml(pdfUrl(q.solutionFile,q.solutionPage))}">Open solution ↗</a>`:""}<span class="key-status ${hasKey?"":"missing"}">${keyLabel}</span></div></article>`;
    };
    const subjectGroups=subjects.filter(subject=>results.some(q=>subjectOf(q)===subject)).map(subject=>{
      const subjectItems=results.filter(q=>subjectOf(q)===subject), topicIds=[...new Set(subjectItems.map(q=>q.topicId))];
      const topicGroups=topicIds.map(id=>({topic:topicById[id]||{name:subjectItems.find(q=>q.topicId===id)?.topic||"Other"},items:subjectItems.filter(q=>q.topicId===id)}));
      const topicMarkup=topicGroups.map(({topic,items})=>`<details class="topic-accordion" ${autoOpenTopics?"open":""}><summary><span class="topic-summary-name">${escapeHtml(topic.name)}</span><span class="topic-summary-meta">${items.length} question${items.length===1?"":"s"}</span><span class="accordion-chevron" aria-hidden="true"></span></summary><div class="topic-exercises">${items.map(renderCard).join("")}</div></details>`).join("");
      return `<details class="subject-accordion" open><summary><span class="subject-mark" aria-hidden="true">${escapeHtml(subject.slice(0,1).toUpperCase())}</span><span class="subject-summary-name">${escapeHtml(subject)}</span><span class="subject-summary-meta">${topicGroups.length} topic${topicGroups.length===1?"":"s"} · ${subjectItems.length} questions</span><span class="accordion-chevron" aria-hidden="true"></span></summary><div class="subject-topics">${topicMarkup}</div></details>`;
    });
    $("libraryGrid").innerHTML=subjectGroups.join("")||`<div class="empty">No materials match those filters. Try a different subject or search.</div>`;
    document.querySelectorAll("[data-practice]").forEach(button=>button.addEventListener("click",()=>{
      forcedQuestionId=button.dataset.practice;
      const q=bank.find(item=>item.id===forcedQuestionId);
      $("subjectSelect").value=subjectOf(q);
      $("topicSelect").value=q.topicId;
      $("sourceSelect").value="all";
      currentQuestion=null; showScreen("practice");
    }));
  }
  function renderProgress() {
    const recent=state.activity;
    const correct=recent.filter(item=>item.correct).length, practiced=topics.filter(t=>state.stats[t.id].history.length);
    $("overallEstimate").textContent=state.answered?levels[overallLevel()]:"Getting started";
    $("overallNote").textContent=state.answered?`${state.answered} answers marked · ${Math.round(correct/Math.max(1,recent.length)*100)}% correct in recent activity. Marks can be reviewed and corrected; this is a practice estimate, not a formal grade.`:"Try some exercises to receive feedback and see your topic profile take shape.";
    const weakest=practiced.slice().sort((a,b)=>accuracy(a.id)-accuracy(b.id))[0];
    const weakestSubject=weakest?.subject||subjectOf(bank.find(q=>q.topicId===weakest?.id)||{});
    $("recommendationText").textContent=weakest?`Review ${weakestSubject} · ${weakest.name} at ${levels[state.stats[weakest.id].level]} level. Recent assessed accuracy for this topic is ${accuracy(weakest.id)}%.`:"Start with a mixed practice session. Your recommendations update as you submit answers.";
    renderTopics("progressTopics");
    $("activityList").innerHTML=recent.length?recent.slice(0,8).map(item=>`<div class="activity-item"><span>${subjects.length>1?`${escapeHtml(item.subject||"Subject")} · `:""}${escapeHtml(item.topic)} · ${escapeHtml(item.title)}${item.note?`<small class="activity-note">${escapeHtml(item.note)}</small>`:""}</span><span class="activity-result ${item.correct?"":"incorrect"}">${item.correct?(item.corrected?"Corrected mark · correct":item.resolvedByStudent?"Student resolved · correct":item.markerType==="answer-key"?"Answer key · correct":item.markerType==="flashcard"?"Self-check · knew it":"AI marked · correct"):(item.corrected?"Corrected mark · incorrect":item.resolvedByStudent?"Student resolved · incorrect":item.markerType==="answer-key"?"Answer key · incorrect":item.markerType==="flashcard"?"Self-check · review again":"AI marked · incorrect")}</span></div>`).join(""):`<div class="empty">Marked attempts will appear here.</div>`;
  }
  function showToast(message) {const toast=$("toast");toast.textContent=message;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2000);}

  function setAccountUI(user) {
    const button=$("accountButton");
    button.textContent=user?.email||"Sign in";
    button.title=user?.email||"Sign in to save your progress";
    $("authSignOut").hidden=!user;
    $("authEmail").hidden=Boolean(user);
    $("authForm").querySelector("label[for='authEmail']").hidden=Boolean(user);
    $("authSubmit").hidden=Boolean(user);
    $("authTitle").textContent=user?"Your study profile":"Save your study progress";
    if(user) $("accountStatus").textContent="Your progress and notes sync to your account.";
    else if(!window.M8_AUTH?.enabled) $("accountStatus").textContent="Sign-in setup is waiting for the Supabase publishable key.";
  }
  let accountSwitch=0;
  async function activateAccount(user) {
    const userId=user?.id||null;
    setAccountUI(user);
    if(userId===activeUserId) return;
    const switchId=++accountSwitch;
    const previousId=activeUserId;
    const previousState=state;
    activeUserId=userId;
    storageKey=`${storageBase}:${userId||"guest"}`;
    state=loadState();
    if(userId && window.M8_AUTH?.enabled) {
      try {
        const remote=await window.M8_AUTH.loadProgress(userId);
        if(switchId!==accountSwitch) return;
        if(remote?.version===1) {
          for(const [questionId,note] of Object.entries(remote.notes||{})) localStorage.setItem(noteKey(questionId),String(note));
          localStorage.setItem(storageKey,JSON.stringify(remote));
          state=loadState();
          $("accountStatus").textContent="Your progress and notes are synced to this account.";
        } else if(!previousId) {
          state=previousState;
          saveState();
          $("accountStatus").textContent="Your study progress is now linked to this account.";
        }
      } catch(error) {
        console.warn("Could not load study progress",error.message);
        $("accountStatus").textContent="Signed in, but cloud progress could not load. Check the database migration and connection.";
      }
    }
    if(switchId!==accountSwitch) return;
    renderOverview(); renderProgress(); renderMeter();
  }

  populateTopicFilters();
  buildCoursePages();
  document.querySelectorAll("[data-screen]").forEach(button=>button.addEventListener("click",()=>showScreen(button.dataset.screen)));
  document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>showScreen(button.dataset.go)));
  $("startPractice").addEventListener("click",()=>{currentQuestion=null;showScreen("practice");});
  $("topicSelect").addEventListener("change",()=>{currentQuestion=null;nextQuestion();});
  $("sourceSelect").addEventListener("change",()=>{currentQuestion=null;nextQuestion();});
  $("newQuestion").addEventListener("click",()=>{currentQuestion=null;nextQuestion();});
  $("subjectSelect").addEventListener("change",()=>{$("topicSelect").value="all";currentQuestion=null;nextQuestion();});
  ["librarySearch","librarySubject","libraryTopic","librarySource"].forEach(id=>$(id).addEventListener(id==="librarySearch"?"input":"change",renderLibrary));
  $("resetProgress").addEventListener("click",()=>{state=freshState();saveState();renderProgress();renderOverview();showToast("Demo progress reset.");});
  $("accountButton").addEventListener("click",()=>{setAccountUI(window.M8_AUTH?.user||null);$("authDialog").showModal();});
  $("authClose").addEventListener("click",()=>$("authDialog").close());
  $("authForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const status=$("accountStatus"),button=$("authSubmit");
    button.disabled=true;status.textContent="Sending your secure sign-in link…";
    try { await window.M8_AUTH.signIn($("authEmail").value);status.textContent="Check your EADA inbox and open the sign-in link on this device."; }
    catch(error) { status.textContent=error.message||"Could not send the sign-in link. Check the project setup and try again."; }
    finally { button.disabled=false; }
  });
  $("authSignOut").addEventListener("click",async()=>{
    try { await window.M8_AUTH.signOut();$("authDialog").close(); }
    catch(error) { $("accountStatus").textContent=error.message||"Could not sign out. Try again."; }
  });
  window.addEventListener("m8-auth-state",event=>{window.M8_AUTH.user=event.detail.user;activateAccount(event.detail.user);});
  if(window.M8_AUTH?.enabled) window.M8_AUTH.getSession().then(session=>activateAccount(session?.user||null)).catch(error=>console.warn("Could not load sign-in session",error.message));
  else setAccountUI(null);
  renderOverview();
})();
