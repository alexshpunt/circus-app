var InputState = _createClass(function InputState() {
  _classCallCheck(this, InputState);
  this.shiftKey = false;
  this.mouseDown = null;
  this.lastKeyCode = null;
  this.lastKeyCodeTime = 0;
  this.lastKeyDispatched = false;
  this.lastSelectionOrigin = null;
  this.lastSelectionTime = 0;
  this.lastIOSEnter = 0;
  this.lastIOSEnterFallbackTimeout = -1;
  this.lastFocus = 0;
  this.lastTouch = 0;
  this.activeTouch = null;
  this.lastChromeDelete = 0;
  this.composing = false;
  this.compositionNode = null;
  this.composingTimeout = -1;
  this.compositionNodes = [];
  this.compositionEndedAt = 0;
  this.compositionID = 1;
  this.mouseSelecting = null;
  this.badSafariComposition = false;
  this.compositionPendingChanges = 0;
  this.domChangeCount = 0;
  this.eventHandlers = Object.create(null);
  this.hideSelectionGuard = null;
});
function initInput(view) {
  var _loop2 = function _loop2() {
    var handler = handlers[event];
    view.dom.addEventListener(event, view.input.eventHandlers[event] = function (event) {
      if (!eventBelongsToView(view, event)) return;
      var type = event.type;
      if (safari && (type == "keydown" || type == "keypress") && event.key == "Enter" && view.input.compositionEndedAt > Date.now() - 200) return;
      if (view.input.composing && (event.type == "keydown" || event.type == "beforeinput") && event.isComposing === false) leaveComposition(view, true);
      if (!runCustomHandler(view, event) && (view.editable || !(event.type in editHandlers))) handler(view, event);
    }, passiveHandlers[event] ? {
      passive: true
    } : undefined);
  };
  for (var event in handlers) {
    _loop2();
  }
  if (safari) view.dom.addEventListener("input", function () {
    return null;
  });
  ensureListeners(view);
}
function setSelectionOrigin(view, origin) {
  view.input.lastSelectionOrigin = origin;
  view.input.lastSelectionTime = Date.now();
}
function destroyInput(view) {
  if (view.input.mouseDown) view.input.mouseDown.done();
  view.domObserver.stop();
  for (var type in view.input.eventHandlers) view.dom.removeEventListener(type, view.input.eventHandlers[type]);
  clearTimeout(view.input.composingTimeout);
  clearTimeout(view.input.lastIOSEnterFallbackTimeout);
}
function ensureListeners(view) {
  view.someProp("handleDOMEvents", function (currentHandlers) {
    for (var type in currentHandlers) if (!view.input.eventHandlers[type]) view.dom.addEventListener(type, view.input.eventHandlers[type] = function (event) {
      return runCustomHandler(view, event);
    });
  });
}
function runCustomHandler(view, event) {
  return view.someProp("handleDOMEvents", function (handlers) {
    var handler = handlers[event.type];
    return handler ? handler(view, event) || event.defaultPrevented : false;
  });
}
function eventBelongsToView(view, event) {
  if (!event.bubbles) return true;
  if (event.defaultPrevented) return false;
  for (var node = event.target; node != view.dom; node = node.parentNode) if (!node || node.nodeType == 11 || node.pmViewDesc && node.pmViewDesc.stopEvent(event)) return false;
  return true;
}
function _dispatchEvent(view, event) {
  if (!runCustomHandler(view, event) && handlers[event.type] && (view.editable || !(event.type in editHandlers))) handlers[event.type](view, event);
}
function dispatchKey(view, event) {
  var input = view.input;
  if (input.lastKeyDispatched || view.composing) return false;
  input.lastKeyDispatched = true;
  if (typeof event == "string") event = keyEvent(event == "Backspace" ? 8 : 13, event);
  return view.someProp("handleKeyDown", function (f) {
    return f(view, event);
  });
}
editHandlers.keydown = function (view, _event) {
  var event = _event;
  view.input.shiftKey = event.keyCode == 16 || event.shiftKey;
  view.input.lastKeyCode = event.keyCode;
  view.input.lastKeyCodeTime = Date.now();
  view.input.lastKeyDispatched = false;
  if (android && chrome && event.keyCode == 13) return;
  if (ios && event.keyCode == 13 && !event.ctrlKey && !event.altKey && !event.metaKey) {
    var now = Date.now();
    view.input.lastIOSEnter = now;
    view.input.lastIOSEnterFallbackTimeout = setTimeout(function () {
      if (view.input.lastIOSEnter == now) {
        dispatchKey(view, "Enter");
        view.input.lastIOSEnter = 0;
      }
    }, 200);
    return;
  }
  if (event.keyCode != 229) view.domObserver.forceFlush(true);
  if (dispatchKey(view, event) || captureKeyDown(view, event)) event.preventDefault();else setSelectionOrigin(view, "key");
};
editHandlers.keyup = function (view, event) {
  if (event.keyCode == 16) view.input.shiftKey = false;
};
editHandlers.keypress = function (view, _event) {
  var event = _event;
  if (!event.charCode || event.ctrlKey && !event.altKey || mac && event.metaKey) return;
  if (view.someProp("handleKeyPress", function (f) {
    return f(view, event);
  })) {
    event.preventDefault();
    return;
  }
  var sel = view.state.selection;
  if (!(sel instanceof prosemirrorState.TextSelection) || !sel.$from.sameParent(sel.$to)) {
    var text = String.fromCharCode(event.charCode);
    var deflt = function deflt() {
      return view.state.tr.insertText(text).scrollIntoView();
    };
    if (!/[\r\n]/.test(text) && !view.someProp("handleTextInput", function (f) {
      return f(view, sel.$from.pos, sel.$to.pos, text, deflt);
    })) view.dispatch(deflt());
    event.preventDefault();
  }
};
function eventCoords(event) {
  return {
    left: event.clientX,
    top: event.clientY
  };
}
function touchCoords(event) {
  if (event.touches.length != 1) return null;
  var touch = event.touches[0];
  return {
    left: touch.clientX,
    top: touch.clientY
  };
}
function runHandlerOnContext(view, propName, pos, inside, event) {
  if (inside == -1) return false;
  var $pos = view.state.doc.resolve(inside);
  var _loop3 = function _loop3(i) {
      if (view.someProp(propName, function (f) {
        return i > $pos.depth ? f(view, pos, $pos.nodeAfter, $pos.before(i), event, true) : f(view, pos, $pos.node(i), $pos.before(i), event, false);
      })) return {
        v: true
      };
    },
    _ret2;
  for (var i = $pos.depth + 1; i > 0; i--) {
    _ret2 = _loop3(i);
    if (_ret2) return _ret2.v;
  }
  return false;
}
function updateSelection(view, selection, origin) {
  if (!view.focused) view.focus();
  if (view.state.selection.eq(selection)) return;
  var tr = view.state.tr.setSelection(selection);
  tr.setMeta("pointer", true);
  view.dispatch(tr);
}
function selectClickedLeaf(view, inside) {
  if (inside == -1) return false;
  var $pos = view.state.doc.resolve(inside),
    node = $pos.nodeAfter;
  if (node && node.isAtom && prosemirrorState.NodeSelection.isSelectable(node)) {
    updateSelection(view, new prosemirrorState.NodeSelection($pos));
    return true;
  }
  return false;
}
function selectClickedNode(view, inside) {
  if (inside == -1) return false;
  var sel = view.state.selection,
    selectedNode,
    selectAt;
  if (sel instanceof prosemirrorState.NodeSelection) selectedNode = sel.node;
  var $pos = view.state.doc.resolve(inside);
  for (var i = $pos.depth + 1; i > 0; i--) {
    var node = i > $pos.depth ? $pos.nodeAfter : $pos.node(i);
    if (prosemirrorState.NodeSelection.isSelectable(node)) {
      if (selectedNode && sel.$from.depth > 0 && i >= sel.$from.depth && $pos.before(sel.$from.depth + 1) == sel.$from.pos) selectAt = $pos.before(sel.$from.depth);else selectAt = $pos.before(i);
      break;
    }
  }
  if (selectAt != null) {
    updateSelection(view, prosemirrorState.NodeSelection.create(view.state.doc, selectAt));
    return true;
  } else {
    return false;
  }
}
function handleSingleClick(view, pos, inside, event, selectNode) {
  return runHandlerOnContext(view, "handleClickOn", pos, inside, event) || view.someProp("handleClick", function (f) {
    return f(view, pos, event);
  }) || (selectNode ? selectClickedNode(view, inside) : selectClickedLeaf(view, inside));
}
function handleDoubleClick(view, pos, inside, event) {
  return runHandlerOnContext(view, "handleDoubleClickOn", pos, inside, event) || view.someProp("handleDoubleClick", function (f) {
    return f(view, pos, event);
  });
}
function handleTripleClick(view, pos, inside, event) {
  return runHandlerOnContext(view, "handleTripleClickOn", pos, inside, event) || view.someProp("handleTripleClick", function (f) {
    return f(view, pos, event);
  });
}
function selectionForTripleClick(doc, inside, selectNodes) {
  if (inside == -1) return doc.inlineContent ? prosemirrorState.TextSelection.create(doc, 0, doc.content.size) : null;
  var $pos = doc.resolve(inside);
  for (var i = $pos.depth + 1; i > 0; i--) {
    var node = i > $pos.depth ? $pos.nodeAfter : $pos.node(i);
    var nodePos = $pos.before(i);
    if (node.inlineContent) return prosemirrorState.TextSelection.create(doc, nodePos + 1, nodePos + 1 + node.content.size);else if (selectNodes && prosemirrorState.NodeSelection.isSelectable(node)) return prosemirrorState.NodeSelection.create(doc, nodePos);
  }
  return null;
}
var wordRE = /[\w_\u00a1-\uffff]+/g;
try {
  wordRE = new RegExp("[\\p{L}\\p{N}_]+", "gu");
} catch (_a) {}
function getWordAt(doc, pos) {
  var $pos = doc.resolve(pos),
    parent = $pos.node();
  if (!parent.inlineContent) return null;
  var context = "",
    from = pos,
    to = pos;
  for (var i = $pos.indexAfter(), sawNonWS = false; i > 0; i--) {
    var prev = parent.child(i - 1);
    if (!prev.text) break;
    var end = from == pos ? pos - $pos.posAtIndex(i - 1) : prev.text.length,
      start = end;
    for (; start > 0; start--) {
      if (/\S/.test(prev.text[start - 1])) sawNonWS = true;else if (sawNonWS) break;
    }
    context = prev.text.slice(start, end) + context;
    from -= end - start;
    if (start || from < pos - 50) break;
  }
  for (var _i7 = $pos.index(), _sawNonWS = false; _i7 < parent.childCount; _i7++) {
    var next = parent.child(_i7);
    if (!next.text) break;
    var _start = to == pos ? pos - $pos.posAtIndex(_i7) : 0,
      _end = _start;
    for (; _end < next.text.length; _end++) {
      if (/\S/.test(next.text[_end])) _sawNonWS = true;else if (_sawNonWS) break;
    }
    context += next.text.slice(_start, _end);
    to += _end - _start;
    if (_end < next.text.length || to > pos + 50) break;
  }
  var lastBefore = from,
    firstAfter = to;
  if (Intl.Segmenter) {
    var _iterator2 = _createForOfIteratorHelper(new Intl.Segmenter(undefined, {
        granularity: "word"
      }).segment(context)),
      _step2;
    try {
      for (_iterator2.s(); !(_step2 = _iterator2.n()).done;) {
        var segment = _step2.value;
        if (segment.isWordLike) {
          var _start2 = segment.index + from,
            _end2 = _start2 + segment.segment.length;
          if (_end2 < pos) lastBefore = _end2;else if (_start2 > pos) {
            firstAfter = _start2;
            break;
          } else return prosemirrorState.TextSelection.create(doc, _start2, _end2);
        }
      }
    } catch (err) {
      _iterator2.e(err);
    } finally {
      _iterator2.f();
    }
  } else {
    wordRE.lastIndex = 0;
    for (var m; m = wordRE.exec(context);) {
      var _start3 = m.index + from,
        _end3 = _start3 + m[0].length;
      if (_end3 < pos) lastBefore = _end3;else if (_start3 > pos) {
        firstAfter = _start3;
        break;
      } else return prosemirrorState.TextSelection.create(doc, _start3, _end3);
    }
  }
  var before = context.slice(lastBefore - from, pos - from),
    after = context.slice(pos - from, firstAfter - from);
  var nonSpaceBefore = /\S*$/.exec(before)[0].length,
    nonSpaceAfter = /^\S*/.exec(after)[0].length;
  if (nonSpaceBefore || nonSpaceAfter) return prosemirrorState.TextSelection.create(doc, pos - nonSpaceBefore, pos + nonSpaceAfter);
  var spaceBefore = /\s*$/.exec(before)[0].length,
    spaceAfter = /^\s*/.exec(after)[0].length;
  return prosemirrorState.TextSelection.create(doc, pos - spaceBefore, pos + spaceAfter);
}
var selectNodeModifier = mac ? "metaKey" : "ctrlKey";
handlers.mousedown = function (view, _event) {
  var event = _event,
    now = Date.now(),
    coords = eventCoords(event);
  view.input.shiftKey = event.shiftKey;
  endComposition(view);
  if (view.input.lastTouch > now - 300) {
    var active = view.input.activeTouch;
    view.input.activeTouch = null;
    if (active && active.start > now - 400 && Math.max(Math.abs(active.left - coords.left), Math.abs(active.top - coords.top)) < 10) {
      var _pos = view.posAtCoords(coords);
      if (_pos != null && handleSingleClick(view, _pos.pos, _pos.inside, event, false)) event.preventDefault();
    }
    return;
  }
  var clickCount = typeof event.detail == "number" ? event.detail : 1;
  var type = clickCount >= 3 ? "tripleClick" : event.detail == 2 ? "doubleClick" : "singleClick";
  if (view.input.mouseDown) view.input.mouseDown.done();
  var pos = view.posAtCoords(coords);
  if (!pos) return;
  if (event.button == 0) {
    if (!view.hasFocus()) {
      focusPreventScroll(view.dom);
      var _active = view.root.activeElement;
      if (_active && !_active.contains(view.dom)) _active.blur();
    }
    var mouseDown = view.input.mouseDown = new MouseDown(view, pos, event, type);
    if (!mouseDown.mightDrag) event.preventDefault();
  } else {
    setSelectionOrigin(view, "pointer");
  }
};
var MouseDown = function () {
  function MouseDown(view, startPos, event, type) {
    _classCallCheck(this, MouseDown);
    var _a;
    this.view = view;
    this.startPos = startPos;
    this.event = event;
    this.type = type;
    this.didMove = false;
    this.lastPos = -1;
    this.anchorRange = null;
    this.startDoc = view.state.doc;
    this.selectNode = !!event[selectNodeModifier];
    this.extend = event.shiftKey;
    this.anchorDoc = this.startDoc;
    var startBase = docBase(view);
    if (this.extend) {
      var sel = view.state.selection;
      this.anchorRange = sel instanceof prosemirrorState.NodeSelection ? {
        from: sel.from,
        to: sel.to
      } : {
        from: sel.anchor,
        to: sel.anchor
      };
      var rect = sel instanceof prosemirrorState.NodeSelection ? view.nodeDOM(sel.from).getBoundingClientRect() : view.coordsAtPos(sel.anchor);
      this.anchorOffset = {
        x: (rect.left + rect.right) / 2 - startBase.x,
        y: (rect.top + rect.bottom) / 2 - startBase.y
      };
    } else {
      this.anchorOffset = {
        x: event.clientX - startBase.x,
        y: event.clientY - startBase.y
      };
    }
    if (type == "singleClick") {
      var selection = view.state.selection;
      var targetNode,
        targetPos,
        targetSelected = false;
      if (selection instanceof prosemirrorState.NodeSelection && selection.from <= startPos.pos && selection.to >= startPos.pos) {
        targetPos = selection.from;
        targetNode = selection.node;
        targetSelected = true;
      } else if (startPos.inside > -1) {
        targetNode = view.state.doc.nodeAt(startPos.inside);
        targetPos = startPos.inside;
      } else {
        var $pos = view.state.doc.resolve(startPos.pos);
        targetNode = $pos.parent;
        targetPos = $pos.depth ? $pos.before() : -1;
      }
      if (targetSelected || targetPos > -1 && targetNode.type.spec.draggable && targetNode.type.spec.selectable !== false) {
        var elt = (_a = view.docView.descAt(targetPos)) === null || _a === void 0 ? void 0 : _a.nodeDOM;
        this.mightDrag = {
          node: targetNode,
          elt: elt,
          pos: targetPos,
          addAttr: false
        };
        if (elt && !elt.draggable) {
          this.mightDrag.addAttr = true;
          view.domObserver.stopped(function () {
            return elt.draggable = true;
          });
        }
      } else {
        this.mightDrag = isInSelection(view, event);
      }
    } else {
      this.mightDrag = false;
    }
    view.root.addEventListener("mouseup", this.up = this.up.bind(this));
    view.root.addEventListener("mousemove", this.move = this.move.bind(this));
    if (!this.mightDrag) this.select(this.startPos);
  }
  return _createClass(MouseDown, [{
    key: "done",
    value: function done() {
      var _this1 = this;
      this.view.root.removeEventListener("mouseup", this.up);
      this.view.root.removeEventListener("mousemove", this.move);
      if (this.view.input.mouseDown == this) this.view.input.mouseDown = null;
      if (_typeof(this.mightDrag) == "object" && this.mightDrag.addAttr) {
        this.view.domObserver.stopped(function () {
          return _this1.mightDrag.elt.removeAttribute("draggable");
        });
      }
    }
  }, {
    key: "maybeRunHandler",
    value: function maybeRunHandler(pos, event) {
      var handler = this.type == "singleClick" ? handleSingleClick : this.type == "doubleClick" ? handleDoubleClick : handleTripleClick;
      return !!handler(this.view, pos.pos, pos.inside, event, this.selectNode);
    }
  }, {
    key: "up",
    value: function up(event) {
      this.done();
      if (!this.view.dom.contains(event.target)) return;
      var pos = this.startPos;
      if (this.view.state.doc != this.startDoc) pos = this.view.posAtCoords(eventCoords(event));
      if (!pos) return;
      var handled = false;
      if (!this.didMove) handled = this.maybeRunHandler(pos, event);
      if (!handled && this.lastPos < 0) this.select(pos);
      event.preventDefault();
    }
  }, {
    key: "move",
    value: function move(event) {
      if (event.buttons == 0) {
        this.done();
        return;
      }
      if (!this.didMove && (Math.abs(this.event.x - event.clientX) > 8 || Math.abs(this.event.y - event.clientY) > 8)) {
        this.didMove = true;
        this.mightDrag = false;
      }
      if (!this.mightDrag) {
        var pos = this.view.posAtCoords(eventCoords(event));
        if (pos) this.select(pos);
      }
      event.preventDefault();
    }
  }, {
    key: "select",
    value: function select(pos) {
      if (pos.pos == this.lastPos) return;
      var first = this.lastPos < 0;
      if (!first) this.didMove = true;
      this.lastPos = pos.pos;
      var view = this.view,
        doc = view.state.doc;
      var selection = this.type == "singleClick" ? clickedRange(view, doc, pos) : this.type == "doubleClick" ? getWordAt(doc, pos.pos) : selectionForTripleClick(doc, pos.inside, first);
      if (!selection) return;
      if (first && !this.extend) {
        this.anchorRange = selection;
      } else if (!first || this.extend) {
        if (!doc.eq(this.anchorDoc)) this.restoreAnchor();
        if (this.anchorRange && this.anchorRange.from < selection.from) selection = selectionBetween(view, doc.resolve(this.anchorRange.from), doc.resolve(selection.to));else if (this.anchorRange && this.anchorRange.to > selection.to) selection = selectionBetween(view, doc.resolve(this.anchorRange.to), doc.resolve(selection.from));
      }
      if (first || !selection.eq(view.state.selection)) {
        view.input.mouseSelecting = pos;
        view.dispatch(view.state.tr.setSelection(selection).setMeta("pointer", true).scrollIntoView());
        view.input.mouseSelecting = null;
      }
    }
  }, {
    key: "restoreAnchor",
    value: function restoreAnchor() {
      var range = this.anchorRange;
      if (!range) return;
      var oldDoc = this.anchorDoc,
        newDoc = this.view.state.doc;
      var diffStart = oldDoc.content.findDiffStart(newDoc.content),
        diffEnd;
      if (diffStart != null && diffStart >= range.to) ;else if ((diffEnd = oldDoc.content.findDiffEnd(newDoc.content)) && diffEnd.a <= range.from) {
        var offset = newDoc.content.size - oldDoc.content.size;
        this.anchorRange = {
          from: range.from + offset,
          to: range.to + offset
        };
      } else {
        var base = docBase(this.view);
        var pos = this.view.posAtCoords({
          left: this.anchorOffset.x + base.x,
          top: this.anchorOffset.y + base.y
        });
        if (!pos) {
          this.anchorRange = null;
        } else {
          this.anchorRange = this.type == "singleClick" ? clickedRange(this.view, newDoc, pos) : this.type == "doubleClick" ? getWordAt(newDoc, pos.pos) : selectionForTripleClick(newDoc, pos.inside, false);
        }
      }
      this.anchorDoc = newDoc;
    }
  }]);
}();
function docBase(view) {
  var rect = view.dom.getBoundingClientRect();
  return {
    x: rect.left - view.dom.scrollLeft,
    y: rect.top - view.dom.scrollTop
  };
}
function clickedRange(view, doc, pos) {
  if (pos.inside > -1) {
    var target = doc.nodeAt(pos.inside);
    if (target.isAtom && prosemirrorState.NodeSelection.isSelectable(target)) return prosemirrorState.NodeSelection.create(doc, pos.inside);
  }
  var $pos = doc.resolve(pos.pos);
  return selectionBetween(view, $pos, $pos, pos.affinity);
}
function isInSelection(view, event) {
  var selection = view.state.selection;
  if (selection.empty) return false;
  var sel = view.domSelection();
  if (!sel || sel.rangeCount == 0) return true;
  var rects = sel.getRangeAt(0).getClientRects();
  for (var i = 0; i < rects.length; i++) {
    var rect = rects[i];
    if (rect.left <= event.clientX && rect.right >= event.clientX && rect.top <= event.clientY && rect.bottom >= event.clientY) return true;
  }
  return false;
}
handlers.touchstart = function (view, event) {
  view.input.lastTouch = Date.now();
  endComposition(view);
  setSelectionOrigin(view, "pointer");
  var pos = touchCoords(event);
  if (pos) view.input.activeTouch = Object.assign({
    start: Date.now()
  }, pos);
};
handlers.touchmove = function (view) {
  view.input.lastTouch = Date.now();
  setSelectionOrigin(view, "pointer");
};
handlers.touchend = function (view) {
  view.input.lastTouch = Date.now();
};
handlers.touchcancel = function (view) {
  view.input.lastTouch = Date.now();
  view.input.activeTouch = null;
};
handlers.contextmenu = function (view) {
  return endComposition(view);
};
var timeoutComposition = android ? 5000 : -1;
editHandlers.compositionstart = editHandlers.compositionupdate = function (view) {
  if (!view.composing) {
    view.domObserver.flush();
    var state = view.state,
      $pos = state.selection.$to;
    if (state.selection instanceof prosemirrorState.TextSelection && state.selection.empty && (state.storedMarks || !$pos.textOffset && $pos.parentOffset && $pos.nodeBefore.marks.some(function (m) {
      return m.type.spec.inclusive === false;
    }) || chrome && windows && selectionBeforeUneditable(view))) {
      view.markCursor = view.state.storedMarks || $pos.marks();
      endComposition(view, true);
      view.markCursor = null;
    } else {
      endComposition(view, !state.selection.empty);
      if (gecko && view.domSel.active && state.selection.empty && $pos.parentOffset && !$pos.textOffset && $pos.nodeBefore.marks.length) {
        for (var _view$domSel$range = view.domSel.range, node = _view$domSel$range.focusNode, offset = _view$domSel$range.focusOffset; node && isElt(node) && offset != 0;) {
          var before = offset < 0 ? node.lastChild : node.childNodes[offset - 1];
          if (!before) break;
          if (isText(before)) {
            var sel = view.domSelection();
            if (sel) sel.collapse(before, before.nodeValue.length);
            break;
          } else {
            node = before;
            offset = -1;
          }
        }
      }
    }
    view.input.composing = true;
  }
  scheduleComposeEnd(view, timeoutComposition);
};
function selectionBeforeUneditable(view) {
  var _view$domSel$range2 = view.domSel.range,
    focusNode = _view$domSel$range2.focusNode,
    focusOffset = _view$domSel$range2.focusOffset;
  if (!focusNode || !isElt(focusNode) || focusOffset >= focusNode.childNodes.length) return false;
  var next = focusNode.childNodes[focusOffset];
  return isElt(next) && next.contentEditable == "false";
}
editHandlers.compositionend = function (view, event) {
  if (view.composing) leaveComposition(view);
};
function leaveComposition(view) {
  var sync = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : false;
  view.input.composing = false;
  view.input.compositionEndedAt = Date.now();
  view.input.compositionPendingChanges = view.domObserver.pendingRecords().length ? view.input.compositionID : 0;
  view.input.compositionNode = null;
  if (view.input.badSafariComposition) view.domObserver.forceFlush();else if (view.input.compositionPendingChanges) Promise.resolve().then(function () {
    return view.domObserver.flush();
  });
  view.input.compositionID++;
  if (sync) endComposition(view);else scheduleComposeEnd(view, 20);
}
function scheduleComposeEnd(view, delay) {
  clearTimeout(view.input.composingTimeout);
  if (delay > -1) view.input.composingTimeout = setTimeout(function () {
    return endComposition(view);
  }, delay);
}
function clearComposition(view) {
  if (view.composing) {
    view.input.composing = false;
    view.input.compositionEndedAt = Date.now();
  }
  for (var node; node = view.input.compositionNodes.pop();) node.markParentDamage();
}
function findCompositionNode(view) {
  var sel = view.domSel.range;
  if (!view.domSel.active || !sel.focusNode) return null;
  var textBefore = textNodeBefore(sel.focusNode, sel.focusOffset);
  var textAfter = textNodeAfter(sel.focusNode, sel.focusOffset);
  if (textBefore && textAfter && textBefore != textAfter) {
    var descAfter = textAfter.pmViewDesc,
      lastChanged = view.domObserver.lastChangedTextNode;
    if (textBefore == lastChanged || textAfter == lastChanged) return lastChanged;
    if (!descAfter || !descAfter.isText(textAfter.nodeValue)) {
      return textAfter;
    } else if (view.input.compositionNode == textAfter) {
      var descBefore = textBefore.pmViewDesc;
      if (!(!descBefore || !descBefore.isText(textBefore.nodeValue))) return textAfter;
    }
  }
  return textBefore || textAfter;
}
function endComposition(view) {
  var restarting = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : false;
  if (android && view.domObserver.flushingSoon >= 0) return;
  view.domObserver.forceFlush();
  clearComposition(view);
  if (restarting || view.docView && view.docView.damage) {
    var sel = selectionFromDOM(view, view.domSel.readRange()),
      cur = view.state.selection;
    if (sel && !sel.eq(cur)) view.dispatch(view.state.tr.setSelection(sel));else if ((view.markCursor || restarting) && !cur.$from.node(cur.$from.sharedDepth(cur.to)).inlineContent) view.dispatch(view.state.tr.deleteSelection());else view.updateState(view.state);
  }
}
function captureCopy(view, dom) {
  if (!view.dom.parentNode) return;
  var wrap = view.dom.parentNode.appendChild(document.createElement("div"));
  wrap.appendChild(dom);
  wrap.style.cssText = "position: fixed; left: -10000px; top: 10px";
  var sel = getSelection(),
    range = document.createRange();
  range.selectNodeContents(dom);
  view.dom.blur();
  sel.removeAllRanges();
  sel.addRange(range);
  setTimeout(function () {
    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    view.focus();
  }, 50);
}
var brokenClipboardAPI = ios && webkit_version < 604;
handlers.copy = editHandlers.cut = function (view, _event) {
  var event = _event;
  var sel = view.state.selection,
    cut = event.type == "cut";
  if (sel.empty) return;
  var data = brokenClipboardAPI ? null : event.clipboardData;
  var slice = sel.content(),
    _serializeForClipboar = _serializeForClipboard(view, slice),
    dom = _serializeForClipboar.dom,
    text = _serializeForClipboar.text;
  if (data) {
    event.preventDefault();
    data.clearData();
    data.setData("text/html", dom.innerHTML);
    data.setData("text/plain", text);
  } else {
    captureCopy(view, dom);
  }
  if (cut) view.dispatch(view.state.tr.deleteSelection().scrollIntoView().setMeta("uiEvent", "cut"));
};
function sliceSingleNode(slice) {
  return slice.openStart == 0 && slice.openEnd == 0 && slice.content.childCount == 1 ? slice.content.firstChild : null;
}
function capturePaste(view, event) {
  if (!view.dom.parentNode) return;
  var plainText = view.input.shiftKey || view.state.selection.$from.parent.type.spec.code;
  var target = view.dom.parentNode.appendChild(document.createElement(plainText ? "textarea" : "div"));
  if (!plainText) target.contentEditable = "true";
  target.style.cssText = "position: fixed; left: -10000px; top: 10px";
  target.focus();
  var plain = view.input.shiftKey && view.input.lastKeyCode != 45;
  setTimeout(function () {
    view.focus();
    if (target.parentNode) target.parentNode.removeChild(target);
    if (plainText) doPaste(view, target.value, null, plain, event);else doPaste(view, target.textContent, target.innerHTML, plain, event);
  }, 50);
}
function doPaste(view, text, html, preferPlain, event) {
  var slice = parseFromClipboard(view, text, html, preferPlain, view.state.selection.$from);
  if (view.someProp("handlePaste", function (f) {
    return f(view, event, slice || prosemirrorModel.Slice.empty);
  })) return true;
  if (!slice) return false;
  var singleNode = sliceSingleNode(slice);
  var tr = singleNode ? view.state.tr.replaceSelectionWith(singleNode, preferPlain) : view.state.tr.replaceSelection(slice);
  view.dispatch(tr.scrollIntoView().setMeta("paste", true).setMeta("uiEvent", "paste"));
  return true;
}
function getText(clipboardData) {
  var text = clipboardData.getData("text/plain") || clipboardData.getData("Text");
  if (text) return text;
  var uris = clipboardData.getData("text/uri-list");
  return uris ? uris.replace(/\r?\n/g, " ") : "";
}
editHandlers.paste = function (view, _event) {
  var event = _event;
  if (view.composing && !android) return;
  var data = brokenClipboardAPI ? null : event.clipboardData;
  var plain = view.input.shiftKey && view.input.lastKeyCode != 45;
  if (data && doPaste(view, getText(data), data.getData("text/html"), plain, event)) event.preventDefault();else capturePaste(view, event);
};
var Dragging = _createClass(function Dragging(slice, move, node) {
  _classCallCheck(this, Dragging);
  this.slice = slice;
  this.move = move;
  this.node = node;
});
var dragCopyModifier = mac ? "altKey" : "ctrlKey";
function dragMoves(view, event) {
  var copy;
  view.someProp("dragCopies", function (test) {
    copy = copy || test(event);
  });
  return copy != null ? !copy : !event[dragCopyModifier];
}
handlers.dragstart = function (view, _event) {
  var event = _event;
  var mouseDown = view.input.mouseDown;
  if (mouseDown) mouseDown.done();
  if (!event.dataTransfer) return;
  var sel = view.state.selection;
  var pos = sel.empty ? null : view.posAtCoords(eventCoords(event));
  var node;
  if (pos && pos.pos >= sel.from && pos.pos <= (sel instanceof prosemirrorState.NodeSelection ? sel.to - 1 : sel.to)) ;else if (mouseDown && _typeof(mouseDown.mightDrag) == "object") {
    node = prosemirrorState.NodeSelection.create(view.state.doc, mouseDown.mightDrag.pos);
  } else if (event.target && isElt(event.target)) {
    var desc = view.docView.nearestDesc(event.target, true);
    if (desc && desc.node.type.spec.draggable && desc != view.docView) node = prosemirrorState.NodeSelection.create(view.state.doc, desc.posBefore);
  }
  var draggedSlice = (node || view.state.selection).content();
  var _serializeForClipboar2 = _serializeForClipboard(view, draggedSlice),
    dom = _serializeForClipboar2.dom,
    text = _serializeForClipboar2.text,
    slice = _serializeForClipboar2.slice;
  if (!event.dataTransfer.files.length || !chrome || chrome_version > 120) event.dataTransfer.clearData();
  event.dataTransfer.setData(brokenClipboardAPI ? "Text" : "text/html", dom.innerHTML);
  event.dataTransfer.effectAllowed = "copyMove";
  if (!brokenClipboardAPI) event.dataTransfer.setData("text/plain", text);
  view.dragging = new Dragging(slice, dragMoves(view, event), node);
};
handlers.dragend = function (view) {
  var dragging = view.dragging;
  window.setTimeout(function () {
    if (view.dragging == dragging) view.dragging = null;
  }, 50);
};
editHandlers.dragover = editHandlers.dragenter = function (_, e) {
  return e.preventDefault();
};
editHandlers.drop = function (view, event) {
  try {
    handleDrop(view, event, view.dragging);
  } finally {
    view.dragging = null;
  }
};
function handleDrop(view, event, dragging) {
  if (!event.dataTransfer) return;
  var eventPos = view.posAtCoords(eventCoords(event));
  if (!eventPos) return;
  var $mouse = view.state.doc.resolve(eventPos.pos);
  var slice = dragging && dragging.slice;
  if (slice) {
    view.someProp("transformPasted", function (f) {
      slice = f(slice, view, false);
    });
  } else {
    slice = parseFromClipboard(view, getText(event.dataTransfer), brokenClipboardAPI ? null : event.dataTransfer.getData("text/html"), false, $mouse);
  }
  var move = !!(dragging && dragMoves(view, event));
  if (view.someProp("handleDrop", function (f) {
    return f(view, event, slice || prosemirrorModel.Slice.empty, move);
  })) {
    event.preventDefault();
    return;
  }
  if (!slice) return;
  event.preventDefault();
  var insertPos = slice ? prosemirrorTransform.dropPoint(view.state.doc, $mouse.pos, slice) : $mouse.pos;
  if (insertPos == null) insertPos = $mouse.pos;
  var tr = view.state.tr;
  if (move) {
    var node = dragging.node;
    if (node) node.replace(tr);else tr.deleteSelection();
  }
  var pos = tr.mapping.map(insertPos);
  var isNode = slice.openStart == 0 && slice.openEnd == 0 && slice.content.childCount == 1;
  var beforeInsert = tr.doc;
  if (isNode) tr.replaceRangeWith(pos, pos, slice.content.firstChild);else tr.replaceRange(pos, pos, slice);
  if (tr.doc.eq(beforeInsert)) return;
  var $pos = tr.doc.resolve(pos);
  if (isNode && prosemirrorState.NodeSelection.isSelectable(slice.content.firstChild) && $pos.nodeAfter && $pos.nodeAfter.sameMarkup(slice.content.firstChild)) {
    tr.setSelection(new prosemirrorState.NodeSelection($pos));
  } else {
    var end = tr.mapping.map(insertPos);
    tr.mapping.maps[tr.mapping.maps.length - 1].forEach(function (_from, _to, _newFrom, newTo) {
      return end = newTo;
    });
    tr.setSelection(selectionBetween(view, $pos, tr.doc.resolve(end)));
  }
  view.focus();
  view.dispatch(tr.setMeta("uiEvent", "drop"));
}
handlers.focus = function (view) {
  view.input.lastFocus = Date.now();
  if (!view.focused) {
    view.domObserver.stopped(function () {
      return view.dom.classList.add("ProseMirror-focused");
    });
    view.focused = true;
    view.domSel.read();
    if (!view.domSel.synced) {
      var startSel = view.domSel.range;
      setTimeout(function () {
        var curSel = view.domSel.readRange();
        if (curSel && startSel.eq(curSel)) view.domSel.sync();
      }, 20);
    }
  }
};
handlers.blur = function (view, _event) {
  var event = _event;
  if (view.focused) {
    view.domObserver.stopped(function () {
      return view.dom.classList.remove("ProseMirror-focused");
    });
    if (event.relatedTarget && view.dom.contains(event.relatedTarget)) view.domSel.deactivate();
    view.focused = false;
  }
};
handlers.beforeinput = function (view, _event) {
  var event = _event;
  if (android && event.inputType == "deleteContentBackward") {
    view.domObserver.flushSoon();
    var domChangeCount = view.input.domChangeCount;
    setTimeout(function () {
      if (view.input.domChangeCount != domChangeCount || view.domObserver.pendingRecords().length) return;
      view.dom.blur();
      view.focus();
      if (dispatchKey(view, "Backspace")) return;
      var $cursor = view.state.selection.$cursor;
      if ($cursor && $cursor.pos > 0) view.dispatch(view.state.tr["delete"]($cursor.pos - 1, $cursor.pos).scrollIntoView());
    }, 50);
  }
};
for (var prop in editHandlers) handlers[prop] = editHandlers[prop];
