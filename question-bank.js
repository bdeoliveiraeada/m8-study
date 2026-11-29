// Course exercise index. Solved-paper question pages use answer-hidden practice
// renders; the original source page is revealed only after an attempt.
(function () {
  const bank = [];
  const BOOKLET = "materials/exercises-booklet.pdf";
  const solutionFiles = {
    c1p1: "materials/solutions-chapter-1-part-1.pdf",
    c1p2: "materials/solutions-chapter-1-part-2.pdf",
    c1p3: "materials/solutions-chapter-1-part-3.pdf",
    c2p1: "materials/solutions-chapter-2-part-1.pdf",
    c2p3: "materials/solutions-chapter-2-part-3.pdf",
    c2p4: "materials/solutions-chapter-2-part-4.pdf",
    c3p1: "materials/solutions-chapter-3-part-1.pdf",
    c3p2c4p1: "materials/solutions-chapter-3-and-4-part-1.pdf",
    c4p2: "materials/solutions-chapter-4-part-2.pdf"
  };
  const levels = ["Easy", "Medium", "Hard", "Advanced"];
  // Pass a different subject when adding another course to the shared study bank.
  function addCourse(topicId, topic, items, keys = {}, subject = "Business and Economics Calculus") {
    for (const [num, title, page, difficulty] of items) {
      const key = keys[num];
      bank.push({
        id: `book-${topicId}-${String(num).replace(/[^a-z0-9]/gi, "-").toLowerCase()}`,
        title: `Exercise ${num} · ${title}`,
        subject, topicId, topic,
        chapter: topic,
        difficulty,
        source: "2025–26 Exercise Booklet",
        sourceType: "booklet",
        file: BOOKLET,
        page,
        solutionFile: key ? solutionFiles[key[0]] : null,
        solutionPage: key ? key[1] : null,
        solutionSame: false
      });
    }
  }
  function addPaper(paperId, paperTitle, file, items, subject = "Business and Economics Calculus") {
    for (const [num, title, page, topicId, topic, difficulty] of items) {
      bank.push({
        id: `${paperId}-ex-${num}`,
        title: `Exercise ${num} · ${title}`,
        subject, topicId, topic, chapter: paperTitle,
        difficulty,
        source: `${paperTitle} · solved paper`,
        sourceType: "papers",
        file, page,
        solutionFile: file,
        solutionPage: page,
        solutionSame: true,
        // The 2023 final has black typeset solutions that need more than color-based redaction.
        practiceSafe: paperId !== "final23"
      });
    }
  }

  addCourse("matrices", "Matrices", [
    [1,"Dimension",6,0],[2,"Transpose matrix",6,0],[3,"Symmetric matrix",6,0],
    [4,"Matrix operations",7,0],[5,"Applications: stock changes",7,0],[6,"Cost analysis",7,1],
    [7,"Square matrix",7,1],[8,"Matrix multiplication",8,1],[9,"Operations with matrices",8,2],
    [10,"Applications: product and campaign costs",9,2]
  ], {1:["c1p1",1],2:["c1p1",1],3:["c1p1",2],4:["c1p1",3],5:["c1p1",3],6:["c1p1",4],7:["c1p1",8],8:["c1p1",8],9:["c1p1",9],10:["c1p1",13]});

  addCourse("systems", "Linear systems and inverses", [
    [11,"Systems with 2 equations",9,1],[12,"Systems with 3 equations",10,2],
    [13,"Inverse of a matrix",11,2],[14,"Inverse of a matrix",11,2],[15,"Inverse matrices",11,3]
  ], {11:["c1p2",1],12:["c1p2",4],13:["c1p2",9],14:["c1p2",9],15:["c1p2",10]});

  addCourse("business_matrices", "Business matrix applications", [
    [16,"Widgets and shims",11,2],[17,"General Motors, Shell, Air France",11,2],
    [18,"Sociology",12,2],[19,"Population",12,2],[20,"Airline company",12,2],
    [21,"Sport",13,2],[22,"Leontief two-industry model",13,2],
    [23,"Leontief two-industry model",13,3],[24,"Leontief three-industry model",14,3],
    [25,"Agriculture, manufacturing and energy",15,3]
  ], {16:["c1p2",11],17:["c1p3",1],18:["c1p3",2],19:["c1p3",3],20:["c1p3",5],21:["c1p3",7],22:["c1p3",9],23:["c1p3",10],24:["c1p3",11],25:["c1p3",14]});

  addCourse("markov", "Markov chains", [
    [26,"Tree diagram",15,0],[27,"Markov chains: S2",16,1],[28,"Transition diagram",16,1],
    [29,"Markov chains",16,2],[30,"Insurance company",17,2],[31,"Travel agent training",17,2],
    [32,"Market share",18,3],[33,"Restaurant",18,3]
  ]);

  addCourse("differentiation", "Differentiation rules", [
    ["1a","Basic derivatives (1)",19,0],["1b","Basic derivatives (2)",20,0],
    [3,"Basic derivatives (3)",21,0],[4,"Sum and difference rules",21,0],[5,"Second power rule",21,1],
    [6,"Product rule",22,1],[7,"Quotient rule",22,1],[8,"Derivatives without the quotient rule",22,1],
    [9,"Derivatives and second power rule",23,2],[10,"Advanced derivatives",23,2],
    [11,"Chain rule: inner and outer functions",23,1],[12,"Chain rule",23,2],
    [13,"Chain rule and power rule",24,2],[14,"Advanced derivatives",24,3],
    [15,"Second power rule and product rule",24,2]
  ], {"1a":["c2p1",1],"1b":["c2p1",1],3:["c2p1",2],4:["c2p1",2],5:["c2p1",3]});

  addCourse("economic_calculus", "Economic applications of differentiation", [
    [16,"Cost, minimum and break-even points",25,2],[17,"Additional and marginal cost",25,1],
    [18,"Additional cost and marginal profit",25,2],[19,"Average and marginal cost",26,2],
    [20,"Demand and profit functions",26,2],[21,"Elasticity",26,2],
    [22,"Price elasticity, revenue and maximum",26,3],[23,"Implicit differentiation",27,1],
    [24,"Implicit differentiation",27,2],[25,"Implicit differentiation: slope",27,2]
  ], {16:["c2p3",1],17:["c2p3",3],18:["c2p3",4],19:["c2p3",5],20:["c2p4",1],21:["c2p3",6],22:["c2p4",2],23:["c2p4",4],24:["c2p4",4],25:["c2p4",5]});

  addCourse("exponentials", "Exponential and logarithmic functions", [
    [1,"Domain of logarithmic functions",28,0],[2,"Derivatives of eˣ",28,1],
    [3,"Demand function with eˣ",28,2],[4,"Derivatives of ln",28,1],
    [5,"Future value and compounding",29,1],[6,"Present value and doubling time",29,1],
    [7,"Present value: initial investment",29,1],[8,"Continuous compounding",29,1],
    [9,"Exponential growth model",29,2]
  ], {1:["c3p1",1],2:["c3p1",2],3:["c3p1",3],4:["c3p1",4],5:["c3p1",6],6:["c3p1",7],7:["c3p1",7],8:["c3p1",7],9:["c3p2c4p1",1]});

  addCourse("optimization", "Optimization", [
    [1,"Maximum revenue and profit",36,2],[2,"Maximum income: car rental agency",36,2],
    [3,"Partial derivatives",36,2],[4,"Lagrange multipliers: minimize",36,3],
    [5,"Lagrange multipliers: maximize",36,3],[6,"Lagrange multipliers: minimize",36,3],
    [7,"Cobb–Douglas productivity",37,3]
  ], {1:["c3p2c4p1",3],2:["c3p2c4p1",6],3:["c3p2c4p1",7],4:["c3p2c4p1",10],5:["c3p2c4p1",11],6:["c4p2",1],7:["c4p2",3]});

  addCourse("integration", "Integration", [
    [1,"Basic integration rules",37,0],[2,"Indefinite integrals",37,0],
    [3,"Revenue function and initial condition",37,1],[4,"Monthly sales and initial condition",39,1],
    [5,"Missile control system and initial condition",39,2],[6,"General power rule",39,2],
    [7,"Exponential functions",39,2],[8,"Logarithmic functions",40,3],
    [9,"Gini index",40,3],[10,"Gini index",40,3]
  ]);

  addPaper("final24","2024 Final", "materials/final-2024-solved.pdf", [
    [1,"Derivatives","1","differentiation","Differentiation rules",2],
    [2,"Technology Leontief matrix",3,"business_matrices","Business matrix applications",2],
    [3,"Markov chains",4,"markov","Markov chains",2],
    [4,"Integrals",6,"integration","Integration",2],
    [5,"Lagrange multiplier",8,"optimization","Optimization",3],
    [6,"Compound interest",10,"exponentials","Exponential and logarithmic functions",1],
    [7,"Optimization: production context",11,"economic_calculus","Economic applications of differentiation",3]
  ]);
  addPaper("final23","2023 Final", "materials/final-2023-solved.pdf", [
    [1,"Matrix operations",1,"matrices","Matrices",1],
    [2,"Linear system with augmented matrices",1,"systems","Linear systems and inverses",2],
    [3,"Leontief input-output model",1,"business_matrices","Business matrix applications",2],
    [4,"Markov chains",2,"markov","Markov chains",2],
    [5,"Derivatives",3,"differentiation","Differentiation rules",3],
    [6,"Compound interest",4,"exponentials","Exponential and logarithmic functions",1],
    [7,"Integrals",4,"integration","Integration",2],
    [8,"Lagrange multipliers",6,"optimization","Optimization",3]
  ]);
  addPaper("mid23","2023 Midterm", "materials/midterm-2023-solved.pdf", [
    [1,"Derivatives",1,"differentiation","Differentiation rules",2],
    [2,"Augmented matrices: market equilibrium",2,"systems","Linear systems and inverses",2],
    [3,"Markov chains: economic growth",4,"markov","Markov chains",2],
    [4,"Optimization: profit and break-even",5,"economic_calculus","Economic applications of differentiation",3]
  ]);
  addPaper("mid24","2024 Midterm", "materials/midterm-2024-solved.pdf", [
    [1,"Derivatives",1,"differentiation","Differentiation rules",2],
    [2,"Augmented matrices: ticket sales",2,"systems","Linear systems and inverses",2],
    [3,"Markov chains: investment portfolio",4,"markov","Markov chains",2],
    [4,"Optimization: profit and break-even",5,"economic_calculus","Economic applications of differentiation",3],
    [5,"Exponential investment models",6,"exponentials","Exponential and logarithmic functions",2]
  ]);

  window.COURSE_BANK = bank.map(q => ({...q, levelName: levels[q.difficulty]}));
  window.COURSE_TOPICS = [
    ["matrices","Matrices","Chapter 1"],["systems","Linear systems and inverses","Chapter 1"],
    ["business_matrices","Business matrix applications","Chapter 1"],["markov","Markov chains","Chapter 1"],
    ["differentiation","Differentiation rules","Chapter 2"],["economic_calculus","Economic applications of differentiation","Chapter 2"],
    ["exponentials","Exponential and logarithmic functions","Chapter 3"],["optimization","Optimization","Chapter 4"],
    ["integration","Integration","Chapter 5"]
  ].map(([id,name,chapter,subject="Business and Economics Calculus"]) => ({id,name,chapter,subject}));
})();
