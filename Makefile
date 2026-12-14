.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara472 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara472 demo

grafico:
	./bin/ara472 grafico > assets/grafico.svg

serve:
	./bin/ara472 serve

assets:
	python3 tools/gerar_assets.py

check: test
	./bin/ara472 grafico > /tmp/ara472-grafico-check.svg
	diff assets/grafico.svg /tmp/ara472-grafico-check.svg
	./bin/ara472 demo > /dev/null

clean:
	rm -rf node_modules dist
