var StoredDOMSel = function () {
  function StoredDOMSel(anchorNode, anchorOffset, focusNode, focusOffset) {
    _classCallCheck(this, StoredDOMSel);
    this.anchorNode = anchorNode;
    this.anchorOffset = anchorOffset;
    this.focusNode = focusNode;
    this.focusOffset = focusOffset;
  }
  return _createClass(StoredDOMSel, [{
    key: "eq",
    value: function eq(sel) {
      return sel.anchorNode == this.anchorNode && sel.anchorOffset == this.anchorOffset && sel.focusNode == this.focusNode && sel.focusOffset == this.focusOffset;
    }
  }], [{
    key: "from",
    value: function from(range) {
      if (range instanceof StoredDOMSel) return range;
      return new StoredDOMSel(range.anchorNode, range.anchorOffset, range.focusNode, range.focusOffset);
    }
  }]);
}();
StoredDOMSel["null"] = new StoredDOMSel(null, 0, null, 0);
var DOMSelState = function () {
  function DOMSelState(view) {
    _classCallCheck(this, DOMSelState);
    this.view = view;
    this.range = StoredDOMSel["null"];
    this.active = false;
    this.synced = false;
    this.suppress = false;
    this.currentDocument = null;
    this.onSelectionChange = this.onSelectionChange.bind(this);
  }
  return _createClass(DOMSelState, [{
    key: "ensureListener",
    value: function ensureListener() {
      var doc = this.view.dom.ownerDocument;
      if (doc != this.currentDocument) {
        if (this.currentDocument) this.currentDocument.removeEventListener("selectionchange", this.onSelectionChange);
        this.currentDocument = doc;
        doc.addEventListener("selectionchange", this.onSelectionChange);
      }
    }
  }, {
    key: "destroy",
    value: function destroy() {
      if (this.currentDocument) {
        this.currentDocument.removeEventListener("selectionchange", this.onSelectionChange);
        this.currentDocument = null;
      }
      this.active = false;
      this.range = StoredDOMSel["null"];
    }
  }, {
    key: "suppressChanges",
    value: function suppressChanges() {
      var _this9 = this;
      this.suppress = true;
      setTimeout(function () {
        return _this9.suppress = false;
      }, 50);
    }
  }, {
    key: "onSelectionChange",
    value: function onSelectionChange() {
      if (this.suppress && this.view.hasFocus()) return this.sync();
      if (this.read()) this.view.domObserver.flush(false);
    }
  }, {
    key: "readRange",
    value: function readRange() {
      var view = this.view;
      var sel = view.dom.isConnected !== false && view.domSelection();
      if (!sel) return StoredDOMSel["null"];
      if (safari && view.root.nodeType === 11 && deepActiveElement(view.dom.ownerDocument) == view.dom) return StoredDOMSel.from(safariShadowSelectionRange(view, sel) || sel);
      return StoredDOMSel.from(sel);
    }
  }, {
    key: "read",
    value: function read() {
      this.ensureListener();
      var sel = hasFocusAndSelection(this.view);
      if (!sel) {
        this.active = false;
        this.range = StoredDOMSel["null"];
        return false;
      }
      if (this.range.eq(sel) && this.active && this.synced) return false;
      this.active = true;
      this.range = sel;
      this.synced = false;
      return true;
    }
  }, {
    key: "sync",
    value: function sync() {
      var _this0 = this;
      var force = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : false;
      var view = this.view;
      if (!view.docView) return;
      this.ensureListener();
      view.domObserver.stopped(function () {
        syncNodeSelection(view, view.state.selection);
        var sel = view.state.selection;
        if (view.input.mouseSelecting || editorOwnsSelection(view)) {
          var _innerViewDesc = innerViewDesc(view.docView, sel.from, sel.to, 0),
            desc = _innerViewDesc.desc,
            start = _innerViewDesc.start;
          if (view.cursorWrapper) {
            selectCursorWrapper(view);
          } else if (desc instanceof CustomNodeViewDesc && desc.spec.setSelection) {
            desc.spec.setSelection(sel.anchor - start, sel.head - start, view.root);
          } else {
            selectionToDOM(view, force, desc, start);
          }
          _this0.synced = _this0.active = true;
        }
        if (sel.visible == view.dom.classList.contains("ProseMirror-hideselection")) {
          if (sel.visible) {
            view.dom.classList.remove("ProseMirror-hideselection");
          } else {
            view.dom.classList.add("ProseMirror-hideselection");
            removeClassOnSelectionChange(view);
          }
        }
        _this0.range = _this0.readRange();
      });
    }
  }, {
    key: "ignore",
    value: function ignore() {
      var sel = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : this.readRange();
      this.range = StoredDOMSel.from(sel);
      this.synced = true;
    }
  }, {
    key: "deactivate",
    value: function deactivate() {
      this.range = StoredDOMSel["null"];
      this.active = this.synced = false;
    }
  }]);
}();
function composedRange(view, sel) {
  if (!sel.getComposedRanges) return null;
  var ranges = sel.getComposedRanges(safari_version < 19 ? view.root : {
    shadowRoots: [view.root]
  });
  return ranges.length ? ranges[0] : null;
}
function safariShadowSelectionRange(view, selection) {
  var range = composedRange(view, selection);
  if (range) return rangeToSelectionRange(view, range);
  var found;
  function read(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    found = event.getTargetRanges()[0];
  }
  view.dom.addEventListener("beforeinput", read, true);
  document.execCommand("indent");
  view.dom.removeEventListener("beforeinput", read, true);
  return found ? rangeToSelectionRange(view, found) : null;
}
function rangeToSelectionRange(view, range) {
  var anchorNode = range.startContainer,
    anchorOffset = range.startOffset;
  var focusNode = range.endContainer,
    focusOffset = range.endOffset;
  var currentAnchor = view.domAtPos(view.state.selection.anchor);
  if (isEquivalentPosition(currentAnchor.node, currentAnchor.offset, focusNode, focusOffset)) {
    var _ref5 = [focusNode, focusOffset, anchorNode, anchorOffset];
    anchorNode = _ref5[0];
    anchorOffset = _ref5[1];
    focusNode = _ref5[2];
    focusOffset = _ref5[3];
  }
  return new StoredDOMSel(anchorNode, anchorOffset, focusNode, focusOffset);
}
function selectionFromDOM(view, domSel) {
  var origin = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : null;
  var doc = view.state.doc;
  if (!domSel.focusNode) return null;
  var nearestDesc = view.docView.nearestDesc(domSel.focusNode),
    inWidget = nearestDesc && nearestDesc.size == 0;
  var head = view.docView.posFromDOM(domSel.focusNode, domSel.focusOffset, 1);
  if (head < 0) return null;
  var $head = doc.resolve(head),
    anchor,
    selection;
  if (selectionCollapsed(domSel)) {
    anchor = head;
    while (nearestDesc && !nearestDesc.node) nearestDesc = nearestDesc.parent;
    if (nearestDesc && nearestDesc.node.isAtom && prosemirrorState.NodeSelection.isSelectable(nearestDesc.node) && nearestDesc.parent && !(nearestDesc.node.isInline && isOnEdge(domSel.focusNode, domSel.focusOffset, nearestDesc.dom))) {
      var pos = nearestDesc.posBefore;
      selection = new prosemirrorState.NodeSelection(head == pos ? $head : doc.resolve(pos));
    } else if (gecko && origin == "key" && head > view.state.selection.to && isElt(domSel.focusNode) && domSel.focusOffset == domSel.focusNode.childNodes.length && nearestDesc && nearestDesc.posAtStart > view.state.selection.to) {
      for (var scan = domSel.focusNode;; scan = scan.parentNode) {
        if (getComputedStyle(scan).overflow != "visible") {
          selection = prosemirrorState.Selection.findFrom(doc.resolve(nearestDesc.posAtStart), 1);
          break;
        }
        if (scan == nearestDesc.dom || scan.nextSibling || !scan.parentNode || !isElt(scan.parentNode)) break;
      }
    }
  } else {
    if (domSel instanceof view.dom.ownerDocument.defaultView.Selection && domSel.rangeCount > 1) {
      var min = head,
        max = head;
      for (var i = 0; i < domSel.rangeCount; i++) {
        var range = domSel.getRangeAt(i);
        min = Math.min(min, view.docView.posFromDOM(range.startContainer, range.startOffset, 1));
        max = Math.max(max, view.docView.posFromDOM(range.endContainer, range.endOffset, -1));
      }
      if (min < 0) return null;
      var _ref6 = max == view.state.selection.anchor ? [max, min] : [min, max];
      var _ref7 = _slicedToArray(_ref6, 2);
      anchor = _ref7[0];
      head = _ref7[1];
      $head = doc.resolve(head);
    } else {
      anchor = view.docView.posFromDOM(domSel.anchorNode, domSel.anchorOffset, 1);
    }
    if (anchor < 0) return null;
  }
  var $anchor = doc.resolve(anchor);
  if (!selection) {
    var bias = origin == "pointer" || view.state.selection.head < $head.pos && !inWidget ? 1 : -1;
    selection = selectionBetween(view, $anchor, $head, bias);
  }
  return selection;
}
function editorOwnsSelection(view) {
  return view.editable ? view.hasFocus() : hasSelection(view, view.domSel.readRange()) && (!document.activeElement || document.activeElement.contains(view.dom));
}
function selectionToDOM(view, force, desc, start) {
  var sel = view.state.selection;
  var anchor = sel.anchor,
    head = sel.head,
    resetEditableFrom,
    resetEditableTo;
  if (brokenSelectBetweenUneditable && !(sel instanceof prosemirrorState.TextSelection)) {
    if (!sel.$from.parent.inlineContent) resetEditableFrom = temporarilyEditableNear(view, sel.from);
    if (!sel.empty && !sel.$from.parent.inlineContent) resetEditableTo = temporarilyEditableNear(view, sel.to);
  }
  var anchorDOM = desc.domFromPos(anchor - start, anchor > start ? -1 : 1);
  var headDOM = head == anchor ? anchorDOM : desc.domFromPos(head - start, head > start ? -1 : 1);
  setSelection(anchor, head, anchorDOM, headDOM, view, force);
  if (brokenSelectBetweenUneditable) {
    if (resetEditableFrom) resetEditable(resetEditableFrom);
    if (resetEditableTo) resetEditable(resetEditableTo);
  }
}
function innerViewDesc(desc, from, to) {
  var start = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : 0;
  for (var i = 0, off = start; i < desc.children.length; i++) {
    var child = desc.children[i],
      end = off + child.size;
    if (from > off && to < end) return innerViewDesc(child, from, to, off + child.border);
    off = end;
  }
  return {
    desc: desc,
    start: start
  };
}
function setSelection(anchor, head, anchorDOM, headDOM, view, force) {
  var brKludge = false;
  if ((gecko || safari) && anchor == head) {
    var _anchorDOM = anchorDOM,
      node = _anchorDOM.node,
      offset = _anchorDOM.offset;
    if (isText(node)) {
      brKludge = !!(offset && node.nodeValue[offset - 1] == "\n");
      if (brKludge && offset == node.nodeValue.length) {
        for (var scan = node, after; scan; scan = scan.parentNode) {
          if (after = scan.nextSibling) {
            if (after.nodeName == "BR") anchorDOM = headDOM = {
              node: after.parentNode,
              offset: domIndex(after) + 1
            };
            break;
          }
          var desc = scan.pmViewDesc;
          if (desc && desc.node && desc.node.isBlock) break;
        }
      }
    } else {
      var prev = node.childNodes[offset - 1];
      brKludge = prev && (prev.nodeName == "BR" || prev.contentEditable == "false");
    }
  }
  var selRange = view.domSel.readRange();
  if (gecko && selRange.focusNode && selRange.focusNode != headDOM.node && isElt(selRange.focusNode)) {
    var _after2 = selRange.focusNode.childNodes[selRange.focusOffset];
    if (_after2 && _after2.contentEditable == "false") force = true;
  }
  if (!(force || brKludge && safari) && isEquivalentPosition(anchorDOM.node, anchorDOM.offset, selRange.anchorNode, selRange.anchorOffset) && isEquivalentPosition(headDOM.node, headDOM.offset, selRange.focusNode, selRange.focusOffset)) {
    return;
  }
  var domSel = view.domSelection(),
    mouse = view.input.mouseSelecting;
  if (mouse && mouse.affinity && anchor == head && mouse.pos == anchor) {
    var affinity = mouse.affinity;
    var _headDOM = headDOM,
      _node3 = _headDOM.node,
      _offset = _headDOM.offset,
      targetNode,
      targetOffset = 0;
    if (isText(_node3) && (affinity > 0 ? _offset < nodeSize(_node3) : _offset > 0)) {
      targetNode = _node3;
      targetOffset = _offset + affinity;
    } else {
      targetNode = (affinity > 0 ? textNodeAfter : textNodeBefore)(_node3, _offset);
      if (targetNode) targetOffset = affinity > 0 ? 1 : targetNode.nodeValue.length - 1;
    }
    if (targetNode) {
      domSel.collapse(targetNode, targetOffset);
      domSel.modify("move", affinity > 0 ? "backward" : "forward", "lineboundary");
      var focusNode = domSel.focusNode,
        focusOffset = domSel.focusOffset;
      if (safari && view.root.nodeType == 11) {
        var range = composedRange(view, domSel);
        if (range) {
          focusNode = range.startContainer;
          focusOffset = range.startOffset;
        }
      }
      if (isEquivalentPosition(_node3, _offset, focusNode, focusOffset)) return;
    }
  }
  writeSelection(domSel, {
    focusNode: headDOM.node,
    focusOffset: headDOM.offset,
    anchorNode: anchorDOM.node,
    anchorOffset: anchorDOM.offset
  });
}
var brokenSelectBetweenUneditable = safari || chrome && chrome_version < 63;
function temporarilyEditableNear(view, pos) {
  var _view$docView$domFrom3 = view.docView.domFromPos(pos, 0),
    node = _view$docView$domFrom3.node,
    offset = _view$docView$domFrom3.offset;
  var after = offset < node.childNodes.length ? node.childNodes[offset] : null;
  var before = offset ? node.childNodes[offset - 1] : null;
  if (safari && after && after.contentEditable == "false") return setEditable(after);
  if ((!after || after.contentEditable == "false") && (!before || before.contentEditable == "false")) {
    if (after) return setEditable(after);else if (before) return setEditable(before);
  }
}
function setEditable(element) {
  element.contentEditable = "true";
  if (safari && element.draggable) {
    element.draggable = false;
    element.wasDraggable = true;
  }
  return element;
}
function resetEditable(element) {
  element.contentEditable = "false";
  if (element.wasDraggable) {
    element.draggable = true;
    element.wasDraggable = null;
  }
}
function removeClassOnSelectionChange(view) {
  var doc = view.dom.ownerDocument;
  doc.removeEventListener("selectionchange", view.input.hideSelectionGuard);
  var domSel = view.domSel.readRange();
  var node = domSel.anchorNode,
    offset = domSel.anchorOffset;
  doc.addEventListener("selectionchange", view.input.hideSelectionGuard = function () {
    if (domSel.anchorNode != node || domSel.anchorOffset != offset) {
      doc.removeEventListener("selectionchange", view.input.hideSelectionGuard);
      setTimeout(function () {
        if (!editorOwnsSelection(view) || view.state.selection.visible) view.dom.classList.remove("ProseMirror-hideselection");
      }, 20);
    }
  });
}
function selectCursorWrapper(view) {
  var domSel = view.domSelection();
  if (!domSel) return;
  var node = view.cursorWrapper.dom,
    img = node.nodeName == "IMG";
  if (img) domSel.collapse(node.parentNode, domIndex(node) + 1);else domSel.collapse(node, 0);
}
function syncNodeSelection(view, sel) {
  if (sel instanceof prosemirrorState.NodeSelection) {
    var desc = view.docView.descAt(sel.from);
    if (desc != view.lastSelectedViewDesc) {
      clearNodeSelection(view);
      if (desc) desc.selectNode();
      view.lastSelectedViewDesc = desc;
    }
  } else {
    clearNodeSelection(view);
  }
}
function clearNodeSelection(view) {
  if (view.lastSelectedViewDesc) {
    if (view.lastSelectedViewDesc.parent) view.lastSelectedViewDesc.deselectNode();
    view.lastSelectedViewDesc = undefined;
  }
}
function selectionBetween(view, $anchor, $head, bias) {
  var sel = view.someProp("createSelectionBetween", function (f) {
    return f(view, $anchor, $head);
  }) || prosemirrorState.TextSelection.between($anchor, $head, bias);
  view.someProp("adjustSelectionFromDOM", function (f) {
    sel = f(view, sel);
  });
  return sel;
}
function hasFocusAndSelection(view) {
  if (view.editable && !view.hasFocus()) return null;
  var sel = view.domSel.readRange();
  return sel && hasSelection(view, sel) ? sel : null;
}
function hasSelection(view, sel) {
  if (!sel.anchorNode) return false;
  try {
    return contains(view.dom, sel.anchorNode) && (view.editable || contains(view.dom, sel.focusNode));
  } catch (_) {
    return false;
  }
}
var handlers = {};
var editHandlers = {};
var passiveHandlers = {
  touchstart: true,
  touchmove: true,
  touchend: true,
  touchcancel: true
};
