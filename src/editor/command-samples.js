  // The groups of the plus menu without an agent, in the form of real/commands.
  const sampleCommands=[
    {kind:'skill',name:'Skill',search:'Search skills…',entries:[
      {name:'Design interfaces',desc:'Check layout, typography and interaction states.'},
      {name:'Fix a bug',desc:'Reproduce the problem and verify the fix.'},
      {name:'Write tests',desc:'Cover the expected behavior and edge cases.'},
      {name:'Self-review',desc:'Review the changes before delivery.'}
    ]},
    {kind:'prompt',name:'Prompt',search:'Search prompts…',entries:[
      {name:'Review changes',desc:'Look for regressions and missing tests. Report findings by severity.'},
      {name:'Explain this code',desc:'Explain the main flow and show a small example.'},
      {name:'Plan implementation',desc:'Break the work into steps and identify the risks.'},
      {name:'Summarize session',desc:'List decisions, open questions and next steps.'}
    ]}
  ];
