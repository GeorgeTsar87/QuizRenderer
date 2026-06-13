class QuizModel {
    constructor(questions) {
        this.questions = questions;
        this.userAnswers = new Array(questions.length).fill(null);
        this.currentIndex = 0;
    }

    getCurrentQuestion() {
        return this.questions[this.currentIndex];
    }

    getCurrentIndex() {
        return this.currentIndex;
    }

    getTotalQuestions() {
        return this.questions.length;
    }

    saveAnswer(answer) {
        this.userAnswers[this.currentIndex] = answer;
        this.saveToStorage();
    }

    goToNext() {
        if (this.currentIndex < this.questions.length - 1) {
            this.currentIndex++;
            this.saveToStorage();
            return true;
        }
        return false;
    }

    goToPrev() {
        if (this.currentIndex > 0) {
            this.currentIndex--;
            this.saveToStorage();
            return true;
        }
        return false;
    }

    isCompleted() {
        return this.userAnswers.every(answer => answer !== null);
    }

    calculateScore() {
        let correct = 0;
        this.questions.forEach((q, idx) => {
            const userAns = this.userAnswers[idx];
            if (userAns !== null && this.isAnswerCorrect(q, userAns)) {
                correct++;
            }
        });
        const total = this.questions.length;
        const percent = total === 0 ? 0 : (correct / total) * 100;
        return { correct, total, percent };
    }

    isAnswerCorrect(question, userAnswer) {
        if (question.type === 'single' || question.type === 'boolean') {
            return userAnswer === question.correct;
        } else if (question.type === 'multiple') {
            if (!Array.isArray(userAnswer)) return false;
            const correctSorted = [...question.correct].sort();
            const userSorted = [...userAnswer].sort();
            return correctSorted.length === userSorted.length &&
                   correctSorted.every((val, i) => val === userSorted[i]);
        } else if (question.type === 'text') {
            return userAnswer.trim().toLowerCase() === question.correct.trim().toLowerCase();
        }
        return false;
    }

    saveToStorage() {
        const data = {
            userAnswers: this.userAnswers,
            currentIndex: this.currentIndex
        };
        localStorage.setItem('quiz_progress', JSON.stringify(data));
    }

    loadFromStorage() {
        const saved = localStorage.getItem('quiz_progress');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                this.userAnswers = data.userAnswers;
                this.currentIndex = data.currentIndex;
            } catch(e) {}
        }
    }
}

class QuizView {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.onAnswer = null;
        this.onNext = null;
        this.onPrev = null;
        this.onFinish = null;
    }

    bindEvents(handlers) {
        this.onAnswer = handlers.onAnswer;
        this.onNext = handlers.onNext;
        this.onPrev = handlers.onPrev;
        this.onFinish = handlers.onFinish;
    }

    renderTimer(secondsLeft) {
        const oldTimer = this.container.querySelector('.quiz-timer');
        if (oldTimer) oldTimer.remove();
        const timerDiv = document.createElement('div');
        timerDiv.className = 'quiz-timer';
        timerDiv.textContent = `⏱️ Осталось: ${secondsLeft} сек.`;
        if (secondsLeft <= 10) timerDiv.classList.add('timer-warning');
        this.container.insertBefore(timerDiv, this.container.firstChild);
    }

    renderQuestion(question, currentIndex, total, userAnswer = null) {
        this.container.innerHTML = '';
        const wrapper = document.createElement('div');
        wrapper.className = 'quiz-wrapper';

        const header = document.createElement('div');
        header.className = 'quiz-header';
        header.textContent = `Вопрос ${currentIndex + 1} из ${total}`;
        wrapper.appendChild(header);

        const textElem = document.createElement('div');
        textElem.className = 'quiz-question';
        textElem.textContent = question.text;
        wrapper.appendChild(textElem);

        const optionsContainer = document.createElement('div');
        optionsContainer.className = 'quiz-options';

        if (question.type === 'single' || question.type === 'boolean') {
            question.options.forEach(opt => {
                const label = document.createElement('label');
                label.className = 'quiz-option';
                const input = document.createElement('input');
                input.type = 'radio';
                input.name = 'answer';
                input.value = opt;
                if (userAnswer === opt) input.checked = true;
                input.addEventListener('change', () => {
                    if (this.onAnswer) this.onAnswer(opt);
                });
                label.appendChild(input);
                label.appendChild(document.createTextNode(opt));
                optionsContainer.appendChild(label);
            });
        } else if (question.type === 'multiple') {
            question.options.forEach(opt => {
                const label = document.createElement('label');
                label.className = 'quiz-option';
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.value = opt;
                if (userAnswer && userAnswer.includes(opt)) input.checked = true;
                input.addEventListener('change', () => {
                    const checked = Array.from(optionsContainer.querySelectorAll('input:checked')).map(i => i.value);
                    if (this.onAnswer) this.onAnswer(checked);
                });
                label.appendChild(input);
                label.appendChild(document.createTextNode(opt));
                optionsContainer.appendChild(label);
            });
        } else if (question.type === 'text') {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'quiz-text-input';
            if (userAnswer) input.value = userAnswer;
            input.addEventListener('input', (e) => {
                if (this.onAnswer) this.onAnswer(e.target.value);
            });
            optionsContainer.appendChild(input);
        }

        wrapper.appendChild(optionsContainer);

        const nav = document.createElement('div');
        nav.className = 'quiz-nav';

        if (currentIndex > 0) {
            const prevBtn = document.createElement('button');
            prevBtn.textContent = 'Назад';
            prevBtn.addEventListener('click', () => { if (this.onPrev) this.onPrev(); });
            nav.appendChild(prevBtn);
        }
        if (currentIndex < total - 1) {
            const nextBtn = document.createElement('button');
            nextBtn.textContent = 'Далее';
            nextBtn.addEventListener('click', () => { if (this.onNext) this.onNext(); });
            nav.appendChild(nextBtn);
        } else {
            const finishBtn = document.createElement('button');
            finishBtn.textContent = 'Завершить';
            finishBtn.addEventListener('click', () => { if (this.onFinish) this.onFinish(); });
            nav.appendChild(finishBtn);
        }
        wrapper.appendChild(nav);
        this.container.appendChild(wrapper);
    }

    renderResult(score, total, percent, userAnswers, questions) {
        this.container.innerHTML = '';
        const resultDiv = document.createElement('div');
        resultDiv.className = 'quiz-result';
        resultDiv.innerHTML = `
            <h2>Результаты теста</h2>
            <p>Правильных ответов: ${score} из ${total} (${percent.toFixed(0)}%)</p>
            <div class="quiz-details">
                ${questions.map((q, i) => `
                    <div class="result-item">
                        <strong>Вопрос ${i+1}:</strong> ${q.text}<br>
                        <em>Ваш ответ:</em> ${this.formatAnswer(userAnswers[i], q)}<br>
                        <em>Правильный ответ:</em> ${this.formatCorrect(q)}
                    </div>
                `).join('')}
            </div>
        `;
        this.container.appendChild(resultDiv);
    }

    formatAnswer(ans, question) {
        if (ans === null) return 'Не дан';
        if (question.type === 'multiple') return ans.join(', ');
        return ans;
    }

    formatCorrect(question) {
        if (question.type === 'multiple') return question.correct.join(', ');
        return question.correct;
    }
}

class QuizController {
    constructor(model, view) {
        this.model = model;
        this.view = view;
        this.timeLeft = 180;
        this.timerInterval = null;

        this.model.loadFromStorage();

        this.view.bindEvents({
            onAnswer: (answer) => this.handleAnswer(answer),
            onNext: () => this.nextQuestion(),
            onPrev: () => this.prevQuestion(),
            onFinish: () => this.finishQuiz()
        });

        this.startTimer();
        this.renderCurrent();
    }

    handleAnswer(answer) {
        this.model.saveAnswer(answer);
    }

    nextQuestion() {
        if (this.model.goToNext()) {
            this.renderCurrent();
        }
    }

    prevQuestion() {
        if (this.model.goToPrev()) {
            this.renderCurrent();
        }
    }

    startTimer() {
        this.timerInterval = setInterval(() => {
            if (this.timeLeft <= 0) {
                clearInterval(this.timerInterval);
                this.finishQuiz();
            } else {
                this.timeLeft--;
                this.view.renderTimer(this.timeLeft);
            }
        }, 1000);
    }

    finishQuiz() {
        if (this.timerInterval) clearInterval(this.timerInterval);
        const score = this.model.calculateScore();
        this.view.renderResult(
            score.correct,
            score.total,
            score.percent,
            this.model.userAnswers,
            this.model.questions
        );
        localStorage.removeItem('quiz_progress');
    }

    renderCurrent() {
        const question = this.model.getCurrentQuestion();
        const idx = this.model.getCurrentIndex();
        const total = this.model.getTotalQuestions();
        const userAnswer = this.model.userAnswers[idx];
        this.view.renderQuestion(question, idx, total, userAnswer);
        this.view.renderTimer(this.timeLeft);
    }
}

const questions = [
    {
        text: "Что такое JavaScript?",
        type: "single",
        options: ["Язык разметки", "Язык программирования", "Стиль оформления"],
        correct: "Язык программирования"
    },
    {
        text: "Какие из перечисленных — фреймворки? (выберите все)",
        type: "multiple",
        options: ["React", "Angular", "HTML", "CSS"],
        correct: ["React", "Angular"]
    },
    {
        text: "Верно ли, что JavaScript и Java — одно и то же?",
        type: "boolean",
        options: ["Да", "Нет"],
        correct: "Нет"
    },
    {
        text: "Напишите имя создателя JavaScript (только фамилия):",
        type: "text",
        options: [],
        correct: "Eich"
    },
        {
        text: "Как объявить переменную в JavaScript, которая не может быть переопределена?",
        type: "single",
        options: ["let", "const", "var"],
        correct: "const"
    },
    {
        text: "Какие из перечисленных значений являются ложными (falsy) в JavaScript?",
        type: "multiple",
        options: ["0", "Пустая строка (``)", "[]", "null"],
        correct: ["0", "Пустая строка (``)", "null"]
    },
    {
        text: "Что выведет console.log(typeof null)?",
        type: "single",
        options: ["\"null\"", "\"object\"", "\"undefined\""],
        correct: "\"object\""
    },
    {
        text: "Какой метод добавляет элемент в конец массива?",
        type: "single",
        options: ["push()", "pop()", "unshift()", "shift()"],
        correct: "push()"
    },
    {
        text: "Что делает оператор `===`?",
        type: "single",
        options: [
            "Сравнивает значения с приведением типов",
            "Сравнивает значения без приведения типов",
            "Присваивает значение"
        ],
        correct: "Сравнивает значения без приведения типов"
    },
    {
        text: "Каким образом можно перебрать все свойства объекта?",
        type: "multiple",
        options: ["for...in", "for...of", "Object.keys().forEach()", "Object.values().forEach()"],
        correct: ["for...in", "Object.keys().forEach()"]
    },
    {
        text: "Сколько будет 2 + '2' в JavaScript?",
        type: "single",
        options: ["4", "'22'", "22", "NaN"],
        correct: "'22'"
    },
    {
        text: "Как правильно создать класс в ES6?",
        type: "single",
        options: ["class MyClass {}", "function MyClass() {}", "MyClass = class {}"],
        correct: "class MyClass {}"
    },
    {
        text: "Что такое event delegation?",
        type: "single",
        options: [
            "Назначение обработчика каждому элементу",
            "Один обработчик на родителя для всех дочерних",
            "Отмена события"
        ],
        correct: "Один обработчик на родителя для всех дочерних"
    },
    {
        text: "Какой метод преобразует JSON-строку в объект?",
        type: "single",
        options: ["JSON.stringify()", "JSON.parse()", "toString()"],
        correct: "JSON.parse()"
    }
];

const model = new QuizModel(questions);
const view = new QuizView('quiz-container');
const controller = new QuizController(model, view);
