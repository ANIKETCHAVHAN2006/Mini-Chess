const express = require("express");
const socket = require("socket.io");
const http = require("http");
const { Chess } = require("chess.js");
const path = require("path");

const app = express();

const server = http.createServer(app);
const io = socket(server);

const chess = new Chess();

let players = {
    white: null,
    black: null
};

app.set("view engine", "ejs");

app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
    res.render("index", {
        title: "Chess Game"
    });
});

io.on("connection", (uniquesocket) => {

    console.log("Player connected:", uniquesocket.id);

    // Assign player role
    if (!players.white) {

        players.white = uniquesocket.id;

        uniquesocket.emit("playerRole", "w");

    } else if (!players.black) {

        players.black = uniquesocket.id;

        uniquesocket.emit("playerRole", "b");

    } else {

        uniquesocket.emit("spectatorRole");

    }

    // Send current board to newly connected player
    uniquesocket.emit("boardState", {
        fen: chess.fen(),
        move: null
    });


    // =========================
    // HANDLE MOVE
    // =========================

    uniquesocket.on("move", (move) => {

        try {

            // Check whose turn it is
            if (
                chess.turn() === "w" &&
                uniquesocket.id !== players.white
            ) {
                uniquesocket.emit("invalidMove", move);
                return;
            }

            if (
                chess.turn() === "b" &&
                uniquesocket.id !== players.black
            ) {
                uniquesocket.emit("invalidMove", move);
                return;
            }

            // Try to make the move
            const result = chess.move(move);

            if (result) {

                console.log(
                    `${result.color} moved ${result.from} to ${result.to}`
                );

                io.emit("boardState", {
                    fen: chess.fen(),
                    move: {
                        from: result.from,
                        to: result.to
                    }
                });

            } else {

                console.log("Invalid move:", move);

                uniquesocket.emit("invalidMove", move);

            }

        } catch (err) {

            console.log("Move error:", err);

            uniquesocket.emit("invalidMove", move);

        }

    });


    // =========================
    // HANDLE RESIGN
    // =========================

    uniquesocket.on("resign", () => {

        let winner = null;

        if (uniquesocket.id === players.white) {

            winner = "Black";

        } else if (uniquesocket.id === players.black) {

            winner = "White";

        } else {

            return;

        }

        console.log(`${winner} wins because opponent resigned.`);

        io.emit("gameResigned", winner);

    });


    // =========================
    // HANDLE RESTART
    // =========================

    uniquesocket.on("restartGame", () => {

        // Only players can restart
        if (
            uniquesocket.id !== players.white &&
            uniquesocket.id !== players.black
        ) {
            return;
        }

        chess.reset();

        console.log("Game restarted by:", uniquesocket.id);

        io.emit("boardState", {
            fen: chess.fen(),
            move: null
        });

    });


    // =========================
    // HANDLE DISCONNECT
    // =========================

    uniquesocket.on("disconnect", () => {

        console.log(
            "Player disconnected:",
            uniquesocket.id
        );

        if (players.white === uniquesocket.id) {

            players.white = null;

            io.emit("opponentDisconnected");

        } else if (players.black === uniquesocket.id) {

            players.black = null;

            io.emit("opponentDisconnected");

        }

    });

});


server.listen(3000, () => {

    console.log("Server is running on port 3000");

});