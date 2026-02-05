// 메모장 앱 클래스
class NotepadApp {
    constructor() {
        this.notes = [];
        this.currentNoteId = null;
        this.autoSaveTimeout = null;

        // DOM 요소
        this.notesList = document.getElementById('notesList');
        this.noteTitle = document.getElementById('noteTitle');
        this.noteContent = document.getElementById('noteContent');
        this.noteCount = document.getElementById('noteCount');
        this.charCount = document.getElementById('charCount');
        this.lastSaved = document.getElementById('lastSaved');
        this.toast = document.getElementById('toast');

        this.init();
    }

    init() {
        this.loadNotes();
        this.bindEvents();
        this.renderNotesList();

        // 첫 번째 메모 선택 또는 새 메모 생성
        if (this.notes.length > 0) {
            this.selectNote(this.notes[0].id);
        } else {
            this.createNewNote();
        }
    }

    bindEvents() {
        // 새 메모 버튼
        document.getElementById('newNoteBtn').addEventListener('click', () => this.createNewNote());

        // 저장 버튼
        document.getElementById('saveBtn').addEventListener('click', () => this.saveCurrentNote());

        // 다운로드 버튼
        document.getElementById('downloadBtn').addEventListener('click', () => this.downloadNote());

        // 삭제 버튼
        document.getElementById('deleteBtn').addEventListener('click', () => this.deleteCurrentNote());

        // 제목 변경
        this.noteTitle.addEventListener('input', () => this.handleTitleChange());

        // 내용 변경
        this.noteContent.addEventListener('input', () => this.handleContentChange());

        // 서식 버튼들
        document.querySelectorAll('.format-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const command = btn.dataset.command;
                if (command) {
                    document.execCommand(command, false, null);
                    this.noteContent.focus();
                }
            });
        });

        // 글자 크기
        document.getElementById('fontSizeSelect').addEventListener('change', (e) => {
            document.execCommand('fontSize', false, e.target.value);
            this.noteContent.focus();
        });

        // 글자 색상
        document.getElementById('colorPicker').addEventListener('input', (e) => {
            document.execCommand('foreColor', false, e.target.value);
            this.noteContent.focus();
        });

        // 키보드 단축키
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                this.saveCurrentNote();
            }
        });
    }

    // 로컬 스토리지에서 메모 불러오기
    loadNotes() {
        const saved = localStorage.getItem('notepadNotes');
        this.notes = saved ? JSON.parse(saved) : [];
    }

    // 로컬 스토리지에 메모 저장
    saveToStorage() {
        localStorage.setItem('notepadNotes', JSON.stringify(this.notes));
    }

    // 메모 목록 렌더링
    renderNotesList() {
        if (this.notes.length === 0) {
            this.notesList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📋</div>
                    <div class="empty-state-text">메모가 없습니다</div>
                </div>
            `;
        } else {
            this.notesList.innerHTML = this.notes.map(note => `
                <div class="note-item ${note.id === this.currentNoteId ? 'active' : ''}" 
                     data-id="${note.id}">
                    <div class="note-item-title">${this.escapeHtml(note.title) || '제목 없음'}</div>
                    <div class="note-item-preview">${this.getPreview(note.content)}</div>
                    <div class="note-item-date">${this.formatDate(note.updatedAt)}</div>
                </div>
            `).join('');

            // 클릭 이벤트 바인딩
            this.notesList.querySelectorAll('.note-item').forEach(item => {
                item.addEventListener('click', () => {
                    this.selectNote(item.dataset.id);
                });
            });
        }

        this.noteCount.textContent = `메모 ${this.notes.length}개`;
    }

    // 새 메모 생성
    createNewNote() {
        const newNote = {
            id: this.generateId(),
            title: '',
            content: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        this.notes.unshift(newNote);
        this.saveToStorage();
        this.selectNote(newNote.id);
        this.renderNotesList();
        this.noteTitle.focus();
        this.showToast('새 메모가 생성되었습니다', 'success');
    }

    // 메모 선택
    selectNote(id) {
        const note = this.notes.find(n => n.id === id);
        if (!note) return;

        this.currentNoteId = id;
        this.noteTitle.value = note.title;
        this.noteContent.innerHTML = note.content;
        this.updateCharCount();
        this.updateLastSaved(note.updatedAt);
        this.renderNotesList();
    }

    // 현재 메모 저장
    saveCurrentNote() {
        if (!this.currentNoteId) return;

        const note = this.notes.find(n => n.id === this.currentNoteId);
        if (!note) return;

        note.title = this.noteTitle.value;
        note.content = this.noteContent.innerHTML;
        note.updatedAt = new Date().toISOString();

        // 최근 수정된 메모를 맨 위로
        const index = this.notes.indexOf(note);
        if (index > 0) {
            this.notes.splice(index, 1);
            this.notes.unshift(note);
        }

        this.saveToStorage();
        this.renderNotesList();
        this.updateLastSaved(note.updatedAt);
        this.showToast('저장되었습니다', 'success');
    }

    // 현재 메모 삭제
    deleteCurrentNote() {
        if (!this.currentNoteId) return;

        if (!confirm('이 메모를 삭제하시겠습니까?')) return;

        const index = this.notes.findIndex(n => n.id === this.currentNoteId);
        if (index === -1) return;

        this.notes.splice(index, 1);
        this.saveToStorage();

        if (this.notes.length > 0) {
            this.selectNote(this.notes[0].id);
        } else {
            this.currentNoteId = null;
            this.noteTitle.value = '';
            this.noteContent.innerHTML = '';
        }

        this.renderNotesList();
        this.showToast('메모가 삭제되었습니다', 'error');
    }

    // 메모 다운로드
    downloadNote() {
        if (!this.currentNoteId) return;

        const note = this.notes.find(n => n.id === this.currentNoteId);
        if (!note) return;

        const title = note.title || '메모';
        const content = this.noteContent.innerText;

        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title}.txt`;
        a.click();
        URL.revokeObjectURL(url);

        this.showToast('다운로드가 시작되었습니다', 'success');
    }

    // 제목 변경 핸들러
    handleTitleChange() {
        this.scheduleAutoSave();
    }

    // 내용 변경 핸들러
    handleContentChange() {
        this.updateCharCount();
        this.scheduleAutoSave();
    }

    // 자동 저장 예약
    scheduleAutoSave() {
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
        }
        this.autoSaveTimeout = setTimeout(() => {
            this.saveCurrentNote();
        }, 2000);
    }

    // 글자 수 업데이트
    updateCharCount() {
        const text = this.noteContent.innerText || '';
        const count = text.replace(/\s/g, '').length;
        this.charCount.textContent = `${count} 글자`;
    }

    // 마지막 저장 시간 업데이트
    updateLastSaved(date) {
        this.lastSaved.textContent = `마지막 저장: ${this.formatDate(date)}`;
    }

    // 토스트 메시지 표시
    showToast(message, type = '') {
        this.toast.textContent = message;
        this.toast.className = 'toast show ' + type;

        setTimeout(() => {
            this.toast.classList.remove('show');
        }, 2500);
    }

    // 유틸리티 함수들
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    getPreview(html) {
        if (!html) return '내용 없음';
        const div = document.createElement('div');
        div.innerHTML = html;
        const text = div.textContent || div.innerText;
        return text.substring(0, 50) || '내용 없음';
    }

    formatDate(dateStr) {
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now - date;

        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return '방금 전';
        if (minutes < 60) return `${minutes}분 전`;
        if (hours < 24) return `${hours}시간 전`;
        if (days < 7) return `${days}일 전`;

        return date.toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }
}

// 앱 시작
document.addEventListener('DOMContentLoaded', () => {
    new NotepadApp();
});
