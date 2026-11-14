(() => {
  const bank = window.COURSE_BANK || [];
  const topics = window.COURSE_TOPICS || [];
  const topicById = Object.fromEntries(topics.map(topic => [topic.id, topic]));
  const subjects = [...new Set(bank.map(q => q.subject || "Other"))].sort((a,b)=>a.localeCompare(b));
  const levels = ["Easy", "Medium", "Hard", "Advanced"];
  const storageKey = "m8-ai-study-v2";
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
  const sourceName = type => ({booklet:"Exercise booklet",papers:"Past papers"}[type] || type.replace(/[-_]/g," ").replace(/\b\w/g,letter=>letter.toUpperCase()));
  function saveState() { localStorage.setItem(storageKey, JSON.stringify(state)); }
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

  function renderTopics(containerId) {
    $(containerId).innerHTML = topics.map(topic => {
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
    $("statAccuracy").innerHTML = all.length ? `${Math.round(correct/all.length*100)}% <small>AI marks · your reviews</small>` : `— <small>no data yet</small>`;
    $("statTopics").innerHTML = `${topics.filter(t=>state.stats[t.id].history.length).length} <small>of ${topics.length}</small>`;
    $("statLevel").textContent = levels[overallLevel()];
    if ($("subjectsCount")) $("subjectsCount").textContent = `${subjects.length} subject${subjects.length===1?"":"s"} in your workspace`;
    if ($("subjectsList")) $("subjectsList").textContent = `${subjects.slice(0,2).join(" · ")}${subjects.length>2?` +${subjects.length-2}`:""}`;
    if ($("panelSubject")) $("panelSubject").textContent = subjects[0] || "Add your first subject";
    if ($("panelSubjectsCount")) $("panelSubjectsCount").textContent = `${subjects.length} subject${subjects.length===1?"":"s"} ready to study`;
    if ($("panelSubjectMark")) $("panelSubjectMark").textContent = (subjects[0]||"+").slice(0,1).toUpperCase();
    renderTopics("overviewTopics");
  }
  function showScreen(name) {
    document.querySelectorAll(".screen").forEach(screen => screen.classList.toggle("visible",screen.id===name));
    document.querySelectorAll(".nav button").forEach(button => button.classList.toggle("active",button.dataset.screen===name));
    $("crumbName").textContent = ({overview:"Home",practice:"Practice",library:"Study bank",progress:"Progress"})[name] || "Home";
    if (name === "overview") renderOverview();
    if (name === "progress") renderProgress();
    if (name === "library") renderLibrary();
    if (name === "practice" && !currentQuestion) nextQuestion();
    window.scrollTo({top:0,behavior:"smooth"});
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
      if (q) { manualChallenge=q.difficulty!==state.adaptiveLevel; return q; }
    }
    manualChallenge=false;
    const subjectFilter = $("subjectSelect").value;
    const topicFilter = $("topicSelect").value;
    const sourceFilter = $("sourceSelect").value;
    let candidates = bank.filter(q => q.practiceSafe!==false && (subjectFilter==="all" || subjectOf(q)===subjectFilter) && (topicFilter==="all" || q.topicId===topicFilter) && (sourceFilter==="all" || sourceType(q)===sourceFilter));
    const levelPool=candidates.filter(q=>q.difficulty===state.adaptiveLevel);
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
    $("questionCard").innerHTML = `<div class="question-top"><div class="tag-row"><span class="tag">${escapeHtml(topic.name)}</span><span class="tag gray">${levels[q.difficulty]}</span></div><span class="question-number">EXERCISE ${String(questionNo).padStart(2,"0")}</span></div><h2>${escapeHtml(q.title)}</h2><div class="question-desc">${escapeHtml(q.source)} · page ${q.page}</div>${manualChallenge?`<div class="source-note">Selected from the study bank as a ${levels[q.difficulty]} challenge. Manual challenges do not change your adaptive level.</div>`:""}<img class="exercise-image" alt="${escapeHtml(q.title)} from the course PDF" src="${escapeHtml(practiceImage(q))}" fetchpriority="high">${sourceMarkup}${keyMarkup}<label class="working-label" for="workingBox">Your working / answer</label><textarea class="working-box" id="workingBox" placeholder="Type your steps or final answer here…"></textarea><div class="symbol-toolbar"><div class="symbol-toolbar-head"><span class="symbol-label">MATHS KEYBOARD</span><span class="keyboard-hint">Click a key to insert it in your working</span></div><div class="symbol-keys">${symbols.map(([label,value,back=0,select=0])=>`<button type="button" class="symbol-key" data-symbol="${escapeHtml(value).replace(/\\n/g,"&#10;")}" data-cursor-back="${back}" data-select-next="${select}" title="Insert ${escapeHtml(label)}">${escapeHtml(label)}</button>`).join("")}</div></div><div class="hint">A local AI model compares your work with the exercise and supplied solution where available. It can make mistakes, so review and challenge its mark.</div><div class="assessment-row" id="assessmentRow"><button class="primary ai-grade-button" id="aiGradeButton">✦&nbsp; Mark my answer with AI</button><span id="aiGradeStatus" aria-live="polite"></span></div><div class="feedback" id="feedback"></div><div class="next-row" id="nextRow"><button class="primary" id="nextButton">Next exercise&nbsp; →</button></div>`;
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
    unlockSolutions(); $("assessmentRow").style.display="none";
    const feedback=$("feedback"); feedback.className="feedback show uncertain";
    const pendingNote=localStorage.getItem(`m8-note-${currentQuestion.id}`)||"";
    const reviewPrompt=currentQuestion.solutionFile?"The worked solution is now available. Review it, then choose how this answer should count.":"No supplied answer key is available. Review your work, then choose how this answer should count.";
    feedback.innerHTML=`<div class="ai-grade-result"><span class="ai-grade-label">AI needs a second look</span><span class="ai-confidence">${escapeHtml(aiResult.confidence)} confidence</span></div><p class="ai-feedback-copy">${escapeHtml(aiResult.feedback)}</p><p class="ai-caution">${reviewPrompt}</p><div class="attempt-review-body"><label for="attemptNote">Your note <span>(optional)</span></label><textarea id="attemptNote" maxlength="500" placeholder="Add a note for yourself or explain your reasoning…">${escapeHtml(pendingNote)}</textarea><div class="attempt-review-actions"><button type="button" class="assessment-button" id="reviewCorrect">I got it right</button><button type="button" class="assessment-button review" id="reviewIncorrect">I need more practice</button><button type="button" class="text-button" id="savePendingNote">Save note</button></div><div class="attempt-review-status" id="attemptReviewStatus" aria-live="polite"></div></div>`;
    $("reviewCorrect").addEventListener("click",()=>recordAssessment(true,aiResult,true,$("attemptNote").value.trim()));
    $("reviewIncorrect").addEventListener("click",()=>recordAssessment(false,aiResult,true,$("attemptNote").value.trim()));
    $("savePendingNote").addEventListener("click",()=>{
      localStorage.setItem(`m8-note-${currentQuestion.id}`,$("attemptNote").value.trim());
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
    state.activity.unshift({attemptId,subject:subjectOf(q),topic:topic.name,title:q.title,correct,originalCorrect:correct,corrected:false,aiStatus:aiResult.status,resolvedByStudent,note:initialNote}); state.activity=state.activity.slice(0,12); localStorage.setItem(`m8-note-${q.id}`,initialNote); saveState();
    unlockSolutions();
    $("assessmentRow").style.display="none";
    const feedback=$("feedback"); feedback.className=`feedback show ${correct?"good":"bad"}`;
    const aiLabel=resolvedByStudent?`AI needs review · You marked it ${correct?"correct":"for review"}`:`AI marked this ${correct?"correct":"incorrect"}`;
    const pendingNote=initialNote||localStorage.getItem(`m8-note-${q.id}`)||"";
    const reviewCaution=q.solutionFile?"Review the supplied solution. AI marking can make mistakes.":"No supplied answer key is available. AI marking can make mistakes, so review your work before accepting the result.";
    feedback.innerHTML=`<div class="ai-grade-result"><span class="ai-grade-label">${escapeHtml(aiLabel)}</span><span class="ai-confidence">${escapeHtml(aiResult.confidence)} confidence</span></div><p class="ai-feedback-copy">${escapeHtml(aiResult.feedback)}</p><p class="ai-caution">${reviewCaution}</p>${change?`<div class="adaptation-change">${escapeHtml(change)}</div>`:""}${globalChange?`<div class="adaptation-change">${escapeHtml(globalChange)}</div>`:""}<details class="attempt-review"><summary>Add a note${resolvedByStudent?"":" or challenge the AI mark"}</summary><div class="attempt-review-body"><label for="attemptNote">Your note <span>(optional)</span></label><textarea id="attemptNote" maxlength="500" placeholder="Add a note for yourself or explain why you disagree…">${escapeHtml(pendingNote)}</textarea><div class="attempt-review-actions"><button type="button" class="text-button" id="saveAttemptNote">Save note</button>${resolvedByStudent?"":`<button type="button" class="text-button" id="disputeAIMark">${correct?"I think this should be marked incorrect":"I got this right"}</button>`}</div><div class="attempt-review-status" id="attemptReviewStatus" aria-live="polite"></div></div></details>`;
    $("saveAttemptNote").addEventListener("click",()=>saveAttemptNote(attemptId));
    $("disputeAIMark")?.addEventListener("click",()=>overrideAIMark(attemptId,!correct,topic));
    $("nextRow").classList.add("show");
    $("nextButton").addEventListener("click",()=>{currentQuestion=null;nextQuestion();});
    renderOverview(); renderMeter();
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
    localStorage.setItem(`m8-note-${currentQuestion.id}`,note);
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
    localStorage.setItem(`m8-note-${q.id}`,note);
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
      const searchable=`${subjectOf(q)} ${q.title} ${q.topic} ${q.chapter} ${q.source}`.toLowerCase();
      return (!search||searchable.includes(search)) && (subjectFilter==="all"||subjectOf(q)===subjectFilter) && (topicFilter==="all"||q.topicId===topicFilter) && (sourceFilter==="all"||source===sourceFilter);
    });
    const resultSubjectCount=new Set(results.map(q=>subjectOf(q))).size;
    $("libraryCount").textContent=`${results.length} question${results.length===1?"":"s"} across ${resultSubjectCount} subject${resultSubjectCount===1?"":"s"} · ${results.filter(q=>q.solutionFile).length} linked solution sources`;
    const autoOpenTopics=topicFilter!=="all"||(Boolean(search)&&results.length<=15);
    const renderCard=q=>{
      const hasKey=Boolean(q.solutionFile);
      const keyLabel=q.solutionSame?"Solved source · answers included":hasKey?"Worked solution linked":"No separate key supplied";
      const questionHref=pdfUrl(q.file,q.page);
      const practiceAction=q.practiceSafe===false?`<button class="library-action primary-action" disabled title="This solved page needs answer cleanup before practice">Not ready for practice</button>`:`<button class="library-action primary-action" data-practice="${escapeHtml(q.id)}">Practise this</button>`;
      return `<article class="library-card"><div class="library-card-top"><div><div class="library-title">${escapeHtml(q.title)}</div><div class="library-topic">${escapeHtml(q.topic)} · ${escapeHtml(q.chapter)}</div></div><span class="topic-level">${levels[q.difficulty]}</span></div><div class="library-source">${escapeHtml(q.source)} · page ${q.page}</div><div class="library-actions">${practiceAction}<a class="library-action" target="_blank" rel="noopener" href="${escapeHtml(questionHref)}">${q.solutionSame?"Open solved paper (answers included) ↗":"Open source page ↗"}</a>${hasKey&&!q.solutionSame?`<a class="library-action" target="_blank" rel="noopener" href="${escapeHtml(pdfUrl(q.solutionFile,q.solutionPage))}">Open solution ↗</a>`:""}<span class="key-status ${hasKey?"":"missing"}">${keyLabel}</span></div></article>`;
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
    $("overallNote").textContent=state.answered?`${state.answered} answers marked · ${Math.round(correct/Math.max(1,recent.length)*100)}% correct in recent activity. AI marks can be reviewed and corrected; this is a practice estimate, not a formal grade.`:"Try some exercises to receive AI feedback and see your topic profile take shape.";
    const weakest=practiced.slice().sort((a,b)=>accuracy(a.id)-accuracy(b.id))[0];
    const weakestSubject=weakest?.subject||subjectOf(bank.find(q=>q.topicId===weakest?.id)||{});
    $("recommendationText").textContent=weakest?`Review ${weakestSubject} · ${weakest.name} at ${levels[state.stats[weakest.id].level]} level. Recent assessed accuracy for this topic is ${accuracy(weakest.id)}%.`:"Start with a mixed practice session. Your recommendations update as you submit answers for AI marking.";
    renderTopics("progressTopics");
    $("activityList").innerHTML=recent.length?recent.slice(0,8).map(item=>`<div class="activity-item"><span>${subjects.length>1?`${escapeHtml(item.subject||"Subject")} · `:""}${escapeHtml(item.topic)} · ${escapeHtml(item.title)}${item.note?`<small class="activity-note">${escapeHtml(item.note)}</small>`:""}</span><span class="activity-result ${item.correct?"":"incorrect"}">${item.correct?(item.corrected?"Corrected from AI · correct":item.resolvedByStudent?"Student resolved · correct":"AI marked · correct"):(item.corrected?"Corrected from AI · incorrect":item.resolvedByStudent?"Student resolved · incorrect":"AI marked · incorrect")}</span></div>`).join(""):`<div class="empty">AI-marked attempts will appear here.</div>`;
  }
  function showToast(message) {const toast=$("toast");toast.textContent=message;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2000);}

  populateTopicFilters();
  document.querySelectorAll("[data-screen]").forEach(button=>button.addEventListener("click",()=>showScreen(button.dataset.screen)));
  document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>showScreen(button.dataset.go)));
  $("startPractice").addEventListener("click",()=>{currentQuestion=null;showScreen("practice");});
  $("topicSelect").addEventListener("change",()=>{currentQuestion=null;nextQuestion();});
  $("sourceSelect").addEventListener("change",()=>{currentQuestion=null;nextQuestion();});
  $("newQuestion").addEventListener("click",()=>{currentQuestion=null;nextQuestion();});
  $("subjectSelect").addEventListener("change",()=>{$("topicSelect").value="all";currentQuestion=null;nextQuestion();});
  ["librarySearch","librarySubject","libraryTopic","librarySource"].forEach(id=>$(id).addEventListener(id==="librarySearch"?"input":"change",renderLibrary));
  $("resetProgress").addEventListener("click",()=>{state=freshState();saveState();renderProgress();renderOverview();showToast("Demo progress reset.");});
  renderOverview();
})();
