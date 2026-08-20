const socket = io();
const chess = new Chess();

// Ensure compatibility between chess.js v0.x and v1.x method names
if (typeof chess.isGameOver !== "function" && typeof chess.game_over === "function") {
    chess.isGameOver = () => chess.game_over();
}
if (typeof chess.isCheckmate !== "function" && typeof chess.in_checkmate === "function") {
    chess.isCheckmate = () => chess.in_checkmate();
}
if (typeof chess.isDraw !== "function" && typeof chess.in_draw === "function") {
    chess.isDraw = () => chess.in_draw();
}
if (typeof chess.inCheck !== "function" && typeof chess.in_check === "function") {
    chess.inCheck = () => chess.in_check();
}

const boardElement = document.querySelector('.chessboard');
const playerRoleElement = document.querySelector("#playerRole");
const statusElement = document.querySelector("#status");
const restartBtn = document.querySelector("#restartBtn");

restartBtn.addEventListener("click", () => {
    socket.emit("restartGame");
});

const resignBtn = document.querySelector("#resignBtn");

resignBtn.addEventListener("click", () => {

    socket.emit("resign");

});

let draggedPiece = null;
let sourceSquare = null;
let playerRole = null;// 'white' or 'black'
let lastMove = null; 

const renderBoard = () => {
    const board = chess.board();
    boardElement.innerHTML = ''; // Clear the board before rendering
    board.forEach((row, rowindex) => {
        row.forEach((square, squareindex) => {
            const squareElement = document.createElement('div');
            squareElement.classList.add('square',
                (rowindex + squareindex) % 2 === 0 ? 'light' : 'dark'
            );
            squareElement.style.position = "relative";

            squareElement.dataset.row = rowindex;
            squareElement.dataset.col = squareindex;
            // 'white' or 'black'
            squareElement.dataset.square =
    `${String.fromCharCode(97 + squareindex)}${8 - rowindex}`;
    if (
    lastMove &&
    (
        squareElement.dataset.square === lastMove.from ||
        squareElement.dataset.square === lastMove.to
    )
) {
    squareElement.classList.add("last-move");
}

            // Rank numbers: 8, 7, 6 ... 1
if (squareindex === 0) {

    const rankElement = document.createElement("span");

    rankElement.innerText = 8 - rowindex;

    rankElement.classList.add(
        "coordinate",
        "rank"
    );

    squareElement.appendChild(rankElement);
}

// File letters: a, b, c ... h
if (rowindex === 7) {

    const fileElement = document.createElement("span");

    fileElement.innerText =
        String.fromCharCode(97 + squareindex);

    fileElement.classList.add(
        "coordinate",
        "file"
    );

    squareElement.appendChild(fileElement);
}

            if(square){
                const pieceElement = document.createElement('div');
                pieceElement.classList.add(
                    'piece',
                    square.color === "w" ? "white" : "black"
                );
                pieceElement.innerText = getPieceUnicode(square);
                pieceElement.draggable = playerRole === square.color && chess.turn() === playerRole;

                pieceElement.addEventListener("dragstart", (e) => {
                    if(pieceElement.draggable){
                        draggedPiece = pieceElement;
                        sourceSquare = {row: rowindex, col: squareindex};
                        e.dataTransfer.setData("text/plain","");
                    }
                });

                pieceElement.addEventListener("dragend", (e) => {
                    draggedPiece = null;
                    sourceSquare = null;
                });

                squareElement.appendChild(pieceElement);
            }

            squareElement.addEventListener("dragover", function (e) {
                e.preventDefault();
            });

            squareElement.addEventListener("drop", function (e) {
                e.preventDefault();
                if(draggedPiece){
                    const targetSource = {
                        row: parseInt(squareElement.dataset.row),
                        col: parseInt(squareElement.dataset.col)
                    };

                    handleMove(sourceSquare, targetSource);
                }
            })
            boardElement.appendChild(squareElement);
        });
    });

    if(playerRole === "b"){
        boardElement.classList.add("flipped");
    } else{
        boardElement.classList.remove("flipped");
    }
};

const handleMove = (source, target) => {

    if (chess.isGameOver()) {
        return;
    }

    const move = {
        from: `${String.fromCharCode(97 + source.col)}${8 - source.row}`,
        to: `${String.fromCharCode(97 + target.col)}${8 - target.row}`,
        promotion: "q"
    };

    socket.emit("move", move);
};

const getPieceUnicode = (piece) => {
    const unicodePieces = {
        w: {
            p: "♙",
            r: "♖",
            n: "♘",
            b: "♗",
            q: "♕",
            k: "♔"
        },
        b: {
            p: "♟",
            r: "♜",
            n: "♞",
            b: "♝",
            q: "♛",
            k: "♚"
        }
    };

    return unicodePieces[piece.color][piece.type];
};

const updateStatus = () => {
    if (chess.isCheckmate()) {
        statusElement.innerText =
            `Checkmate! ${chess.turn() === "w" ? "Black" : "White"} wins!`;
        return;
    }

    if (chess.isDraw()) {
        statusElement.innerText = "Game Draw!";
        return;
    }

    if (chess.inCheck()) {
        statusElement.innerText =
            `${chess.turn() === "w" ? "White" : "Black"} is in Check!`;
        return;
    }

    statusElement.innerText =
        `${chess.turn() === "w" ? "White" : "Black"}'s turn`;
};

socket.on("playerRole", function (role) {
    playerRole = role;

    if (role === "w") {
        playerRoleElement.innerText = "You are playing as White ♔";
    } else {
        playerRoleElement.innerText = "You are playing as Black ♚";
    }

    renderBoard();
    updateStatus();
});

socket.on("spectatorRole", function () {
    playerRole = null;
    playerRoleElement.innerText = "You are a Spectator 👀";
    renderBoard();
});

socket.on("boardState", function (data) {

    chess.load(data.fen);

    lastMove = data.move;

    renderBoard();

    updateStatus();

});

socket.on("opponentDisconnected", () => {
    statusElement.innerText = "Opponent disconnected.";
});

socket.on("gameResigned", (winner) => {

    statusElement.innerText =
        `${winner} wins! Opponent resigned.`;

});

socket.on("invalidMove", () => {
    renderBoard();
    updateStatus();
});

renderBoard();
updateStatus();
