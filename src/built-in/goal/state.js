// The goal of a chat, as the entries of its history tell it. The window and `circus goal` read it in the same way.
const TYPE = 'goal';
const KINDS = {
  finite:'Finite: reached at some point; the agent then finishes it',
  standing:'Standing: an ongoing direction; after each stop the agent checks that it still moves towards it'
};

/**
 * entries: the data of the entries of this type, the oldest first. Returns {goal, pending, proposals, armed, last}.
 * goal: {id, title, objective, kind, status: 'active' | 'finished' | 'blocked', reason}. pending: the proposal that waits
 * for the user. proposals: all of them by their IDs, with outcome 'confirmed' | 'rejected' | 'replaced' | 'cleared' and
 * comment. armed: the user confirmed a goal after the last check. last: the event of the last entry.
 */
function read(entries) {
  const proposals = new Map();
  let goal,pending,armed = false,last;
  const settle = outcome => {
    if (pending) pending.outcome = outcome;
    pending = undefined;
  };
  for (const data of entries) {
    last = data.event;
    if (data.event === 'proposed') {
      settle('replaced');
      pending = {id:data.id,title:data.title,objective:data.objective,kind:data.kind};
      proposals.set(data.id,pending);
    } else if (data.event === 'check') armed = false;
    else if (data.event === 'finished' && goal) goal = {...goal,status:'finished'};
    else if (data.event === 'blocked' && goal) goal = {...goal,status:'blocked',reason:data.reason};
    else if (data.event === 'cleared') {
      settle('cleared');
      goal = undefined;
    }
    // The rest decides about the proposal that waits. A press on an older card has no effect.
    if (!pending || data.proposal !== pending.id) continue;
    if (data.event === 'commented') pending.comment = data.text;
    else if (data.event === 'rejected') settle('rejected');
    else if (data.event === 'confirmed') {
      goal = {id:pending.id,title:pending.title,objective:pending.objective,kind:pending.kind,status:'active'};
      armed = true;
      settle('confirmed');
    }
  }
  return {goal,pending,proposals,armed,last};
}

const block = ({kind,title,objective}) => `<goal kind="${kind}" title="${title.replaceAll('"',"'")}">\n${objective.trim()}\n</goal>`;
/** What the agent gets again after a compaction of its context. */
const contextOf = goal => `The user confirmed this goal for the session:\n${block(goal)}\nKeep your work aimed at it. When the user's messages show that the goal has changed, propose an updated goal with \`circus goal propose\`.`;

module.exports = {TYPE,KINDS,read,block,contextOf};
