module.exports=`
/* The one row for a step, in chat work groups and in History: start, name, argument, then the
   duration in a column at the right edge. All text shares one baseline. Only the name is dark and
   semibold. Thinking is a step too, with its text as the argument. */
#main :is(.call,.thought) {max-width:none;margin-inline:-6px}
#main :is(.call,.thought)>summary {
  display:flex;align-items:baseline;gap:9px;min-height:27px;padding:0 9px;border-radius:6.6px;
  color:var(--muted);line-height:27px;white-space:nowrap;
}
#main :is(.call,.thought)>summary>time {flex:none;font-variant-numeric:tabular-nums}
#main :is(.call,.thought)>summary>.chevron {margin-left:-3px}
#main :is(.call,.thought)>summary>strong {
  min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--text);font-weight:var(--strong,600);
}
#main .call>summary>.pending {align-self:center;line-height:9px}
#main .thought {color:var(--muted)}
#main .thought[open]>summary>.argument {visibility:hidden} /* The full text is right below. */
#main .thought>em {
  display:block;padding:6.6px 9px;overflow-wrap:anywhere;user-select:text;
}

/* The width of the actions: three, or four for a call in the chat. A heading has one. */
#main summary {--actions:76px}
#chat .call>summary {--actions:103px}
/* The name gives way before the argument gets too short for the actions over it. */
#main summary>.argument {flex:1 1 0;min-width:var(--actions);overflow:hidden;text-overflow:ellipsis}
#main :is(.call,.thought)>summary>time:nth-of-type(2) {order:3;min-width:42px;text-align:right}

/* Every step responds to the pointer. */
#main :is(.call,.thought)>summary:hover {background:var(--hover)}
#main .call.failed>summary {background:color-mix(in srgb,#b15555 19%,var(--bg))}
#main .call.failed>summary:hover {background:color-mix(in srgb,#b15555 28%,var(--bg))}
#activity :is(.delivery,.compact-run) {padding-inline:3px;border-radius:6.6px}
#activity :is(.delivery,.compact-run):hover {background:var(--hover)}

/* The actions take no space. They sit over the end of the argument, which fades out under them. */
#main .call-actions {
  position:relative;z-index:1; /* The fade puts the argument above unpositioned siblings. */
  order:1;align-self:center;display:flex;align-items:center;justify-content:flex-end;width:0;margin-left:-9px;
}
#main :is(.call-actions button,.work-jump) {
  display:grid;place-items:center;flex:none;width:26.4px;height:26.4px;border-radius:6px;
  color:var(--icon);opacity:0;pointer-events:none;
}
#main :is(.call-actions button,.work-jump):hover {background:var(--hover);color:var(--icon-hover)}
#main :is(.call-actions,.work-jump) svg {width:16px;height:16px;stroke:currentColor}
#main summary:is(:hover,:focus-visible,:has(:focus-visible)) .work-jump,
#main summary:is(:hover,:focus-visible,:has(:focus-visible))>.call-actions button {opacity:1;pointer-events:auto}
#main summary:is(:hover,:focus-visible,:has(:focus-visible))>.argument {
  mask-image:linear-gradient(to left,transparent var(--actions),black calc(var(--actions) + 16px));
}

/* In a very narrow column the name says more than the rest. The actions cover its end only while they show. */
@container steps (max-width:360px) {
  #main summary>.argument {min-width:0}
  #main summary:is(:hover,:focus-visible,:has(:focus-visible))>.call-actions button {background:var(--hover)}
  /* A failure takes the room of the argument, so the argument and the duration go to a second line. */
  #main .call>summary:has(>.step-failed) {flex-wrap:wrap}
  #main .call>summary>.step-failed {margin-left:auto}
  #main .call>summary:has(>.step-failed)>.argument {order:3;flex-basis:60%}
  #main .call>summary:has(>.step-failed)>.call-actions {order:4}
  #main .call>summary:has(>.step-failed)>time:nth-of-type(2) {order:5}
}
@media(max-width:680px) {
  #main :is(.call,.thought)>summary {gap:4px}
  #main :is(.call,.thought)>summary>.chevron {margin-left:0}
  #main .call-actions {margin-left:-4px}
  #chat .call>summary {--actions:89px}
}
`;
